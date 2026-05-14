import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import rateLimit from 'express-rate-limit';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import { storage, sanitizeUser } from './storage.js';
import { authRequired } from './auth-middleware.js';
import {
  signAccessToken,
  signRefreshToken,
  signMfaTempToken,
  verifyRefreshToken,
  verifyMfaTempToken,
  hashToken,
} from './tokens.js';
import {
  generateMfaSecret,
  generateQrDataUrl,
  verifyTotp,
  generateBackupCodes,
  hashCodes,
  verifyBackupCode,
} from './mfa.js';
import { sendOtpEmail } from './mail.js';

dotenv.config();

const app = express();
const PORT = Number(process.env.PORT || 5000);

app.use(helmet());
app.use(cors({
  origin: 'http://localhost:5173',
  credentials: true
}));
app.use(express.json({ limit: '2mb' }));
app.use(cookieParser());

const authLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
});

const otpLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 10,
  standardHeaders: true,
  legacyHeaders: false,
});

const refreshTokenAllowlist = new Map(); // jti -> { userId, exp }
const emailOtpStore = new Map(); // tempTokenHash -> { codeHash, expiresAt, email }
const backupCodeHint = (codes) => codes.slice(0, 2).join('-');

function issueSession(res, user) {
  const accessToken = signAccessToken(user);
  const { token: refreshToken, jti } = signRefreshToken(user);
  refreshTokenAllowlist.set(jti, {
    userId: user.id,
    exp: Date.now() + 7 * 24 * 60 * 60 * 1000
  });

  res.cookie('refreshToken', refreshToken, {
    httpOnly: true,
    secure: false,
    sameSite: 'lax',
    maxAge: 7 * 24 * 60 * 60 * 1000
  });

  return { accessToken };
}

function cleanupExpiredEmailOtps() {
  const now = Date.now();
  for (const [key, val] of emailOtpStore.entries()) {
    if (val.expiresAt <= now) emailOtpStore.delete(key);
  }
}
setInterval(cleanupExpiredEmailOtps, 30_000).unref();

app.get('/api/health', (req, res) => {
  res.json({ ok: true, service: 'MFA Demo API', time: new Date().toISOString() });
});

app.post('/api/auth/register', authLimiter, async (req, res) => {
  const schema = z.object({
    name: z.string().min(2),
    email: z.string().email(),
    password: z.string().min(8)
  });

  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid input.', issues: parsed.error.issues });

  const { name, email, password } = parsed.data;
  if (storage.getUserByEmail(email)) {
    return res.status(409).json({ message: 'User already exists.' });
  }

  const passwordHash = await bcrypt.hash(password, 12);
  const user = storage.createUser({ name, email, passwordHash });
  return res.status(201).json({ message: 'Account created.', user });
});

app.post('/api/auth/login', authLimiter, async (req, res) => {
  const schema = z.object({
    email: z.string().email(),
    password: z.string().min(1)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid input.' });

  const user = storage.getUserByEmail(parsed.data.email);
  if (!user) return res.status(401).json({ message: 'Invalid email or password.' });

  const ok = await bcrypt.compare(parsed.data.password, user.passwordHash);
  if (!ok) return res.status(401).json({ message: 'Invalid email or password.' });

  if (!user.mfaEnabled) {
    const session = issueSession(res, user);
    return res.json({
      message: 'Login successful.',
      mfaRequired: false,
      user: sanitizeUser(user),
      ...session
    });
  }

  const tempToken = signMfaTempToken(user);
  return res.json({
    message: 'MFA required.',
    mfaRequired: true,
    tempToken,
    user: sanitizeUser(user)
  });
});

app.post('/api/auth/mfa/setup', authRequired, async (req, res) => {
  const user = storage.getUserById(req.auth.sub);
  if (!user) return res.status(404).json({ message: 'User not found.' });
  if (user.mfaEnabled) {
    return res.status(400).json({ message: 'MFA is already enabled for this account.' });
  }

  const secret = generateMfaSecret(user.email);
  storage.updateUser(user.id, {
    mfaTempSecret: secret.base32
  });

  const qrCodeDataUrl = await generateQrDataUrl(secret.otpauth_url);
  return res.json({
    message: 'MFA setup created.',
    secretBase32: secret.base32,
    otpauthUrl: secret.otpauth_url,
    qrCodeDataUrl
  });
});

app.post('/api/auth/mfa/enable', authRequired, async (req, res) => {
  const schema = z.object({
    code: z.string().min(6).max(8)
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid code.' });

  const user = storage.getUserById(req.auth.sub);
  if (!user || !user.mfaTempSecret) {
    return res.status(400).json({ message: 'No MFA setup found. Start setup first.' });
  }

  const ok = verifyTotp({ secretBase32: user.mfaTempSecret, token: parsed.data.code });
  if (!ok) return res.status(400).json({ message: 'Invalid authenticator code.' });

  const backupCodes = generateBackupCodes(8);
  const backupCodesHash = await hashCodes(backupCodes);

  storage.updateUser(user.id, {
    mfaEnabled: true,
    mfaMethod: 'totp',
    mfaSecret: user.mfaTempSecret,
    mfaTempSecret: null,
    mfaBackupCodesHash: backupCodesHash
  });

  return res.json({
    message: 'MFA enabled successfully.',
    backupCodes,
    backupCodeHint: backupCodeHint(backupCodes)
  });
});

app.post('/api/auth/mfa/send-email-otp', otpLimiter, async (req, res) => {
  const schema = z.object({ tempToken: z.string().min(10) });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid request.' });

  try {
    const payload = verifyMfaTempToken(parsed.data.tempToken);
    const user = storage.getUserById(payload.sub);
    if (!user) return res.status(404).json({ message: 'User not found.' });

    const code = String(Math.floor(100000 + Math.random() * 900000));
    const codeHash = await bcrypt.hash(code, 10);
    const tempHash = hashToken(parsed.data.tempToken);

    emailOtpStore.set(tempHash, {
      codeHash,
      expiresAt: Date.now() + 5 * 60 * 1000,
      email: user.email
    });

    const mailResult = await sendOtpEmail({ to: user.email, code });

    return res.json({
      message: 'OTP sent to email.',
      devMode: mailResult.devMode,
      codeInDevOnly: mailResult.devMode ? code : undefined
    });
  } catch {
    return res.status(401).json({ message: 'Temp session expired or invalid.' });
  }
});

app.post('/api/auth/mfa/verify-login', otpLimiter, async (req, res) => {
  const schema = z.object({
    tempToken: z.string().min(10),
    code: z.string().min(6).max(20),
    method: z.enum(['totp', 'email', 'backup']).default('totp')
  });
  const parsed = schema.safeParse(req.body);
  if (!parsed.success) return res.status(400).json({ message: 'Invalid request.' });

  try {
    const payload = verifyMfaTempToken(parsed.data.tempToken);
    const user = storage.getUserById(payload.sub);
    if (!user) return res.status(404).json({ message: 'User not found.' });

    if (parsed.data.method === 'totp') {
      const ok = verifyTotp({ secretBase32: user.mfaSecret, token: parsed.data.code });
      if (!ok) return res.status(400).json({ message: 'Invalid authenticator code.' });
      const session = issueSession(res, user);
      return res.json({
        message: 'MFA verification successful.',
        user: sanitizeUser(user),
        ...session
      });
    }

    if (parsed.data.method === 'email') {
      const record = emailOtpStore.get(hashToken(parsed.data.tempToken));
      if (!record) return res.status(400).json({ message: 'Email OTP not found. Request a new one.' });
      if (Date.now() > record.expiresAt) {
        emailOtpStore.delete(hashToken(parsed.data.tempToken));
        return res.status(400).json({ message: 'Email OTP expired.' });
      }
      const match = await bcrypt.compare(parsed.data.code, record.codeHash);
      if (!match) return res.status(400).json({ message: 'Invalid email OTP.' });
      emailOtpStore.delete(hashToken(parsed.data.tempToken));
      const session = issueSession(res, user);
      return res.json({
        message: 'MFA verification successful.',
        user: sanitizeUser(user),
        ...session
      });
    }

    if (parsed.data.method === 'backup') {
      const index = await verifyBackupCode(parsed.data.code, user.mfaBackupCodesHash);
      if (index === -1) return res.status(400).json({ message: 'Invalid backup code.' });
      const updated = [...user.mfaBackupCodesHash];
      updated.splice(index, 1);
      storage.updateUser(user.id, { mfaBackupCodesHash: updated });
      const session = issueSession(res, user);
      return res.json({
        message: 'Backup code accepted.',
        user: sanitizeUser(user),
        ...session
      });
    }

    return res.status(400).json({ message: 'Unsupported MFA method.' });
  } catch {
    return res.status(401).json({ message: 'Temp session expired or invalid.' });
  }
});

app.post('/api/auth/refresh', async (req, res) => {
  const token = req.cookies.refreshToken;
  if (!token) return res.status(401).json({ message: 'Missing refresh token.' });

  try {
    const payload = verifyRefreshToken(token);
    const jti = payload.jti;
    if (!refreshTokenAllowlist.has(jti)) {
      return res.status(401).json({ message: 'Refresh token revoked.' });
    }

    const user = storage.getUserById(payload.sub);
    if (!user) return res.status(404).json({ message: 'User not found.' });

    const accessToken = signAccessToken(user);
    return res.json({ accessToken });
  } catch {
    return res.status(401).json({ message: 'Invalid or expired refresh token.' });
  }
});

app.post('/api/auth/logout', async (req, res) => {
  const token = req.cookies.refreshToken;
  if (token) {
    try {
      const payload = verifyRefreshToken(token);
      refreshTokenAllowlist.delete(payload.jti);
    } catch {}
  }
  res.clearCookie('refreshToken');
  res.json({ message: 'Logged out.' });
});

app.get('/api/auth/me', authRequired, (req, res) => {
  const user = storage.getUserById(req.auth.sub);
  if (!user) return res.status(404).json({ message: 'User not found.' });
  res.json({ user: sanitizeUser(user) });
});

app.get('/api/debug/users', (req, res) => {
  res.json({ users: storage.listUsers() });
});

app.listen(PORT, () => {
  console.log(`MFA Demo API running on http://localhost:${PORT}`);
});
