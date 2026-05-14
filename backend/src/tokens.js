import jwt from 'jsonwebtoken';
import crypto from 'crypto';

const ACCESS_EXPIRES_IN = '15m';
const REFRESH_EXPIRES_IN = '7d';
const MFA_TEMP_EXPIRES_IN = '5m';

export function signAccessToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, name: user.name, mfaVerified: true },
    process.env.JWT_SECRET,
    { expiresIn: ACCESS_EXPIRES_IN }
  );
}

export function signRefreshToken(user) {
  const jti = crypto.randomUUID();
  const token = jwt.sign(
    { sub: user.id, jti, type: 'refresh' },
    process.env.JWT_REFRESH_SECRET,
    { expiresIn: REFRESH_EXPIRES_IN }
  );
  return { token, jti };
}

export function signMfaTempToken(user) {
  return jwt.sign(
    { sub: user.id, email: user.email, type: 'mfa_temp' },
    process.env.JWT_SECRET,
    { expiresIn: MFA_TEMP_EXPIRES_IN }
  );
}

export function verifyAccessToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET);
}

export function verifyRefreshToken(token) {
  return jwt.verify(token, process.env.JWT_REFRESH_SECRET);
}

export function verifyMfaTempToken(token) {
  return jwt.verify(token, process.env.JWT_SECRET);
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}
