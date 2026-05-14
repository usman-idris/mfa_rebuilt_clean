import speakeasy from 'speakeasy';
import QRCode from 'qrcode';
import bcrypt from 'bcryptjs';
import crypto from 'crypto';

export function generateMfaSecret(email) {
  return speakeasy.generateSecret({
    name: `${process.env.APP_NAME || 'MFA Demo'} (${email})`,
    issuer: process.env.APP_NAME || 'MFA Demo',
    length: 20
  });
}

export async function generateQrDataUrl(otpauthUrl) {
  return QRCode.toDataURL(otpauthUrl, { errorCorrectionLevel: 'M' });
}

export function verifyTotp({ secretBase32, token }) {
  return speakeasy.totp.verify({
    secret: secretBase32,
    encoding: 'base32',
    token,
    window: 1
  });
}

export function generateBackupCodes(count = 8) {
  const codes = [];
  for (let i = 0; i < count; i++) {
    codes.push(crypto.randomBytes(4).toString('hex').toUpperCase());
  }
  return codes;
}

export async function hashCodes(codes) {
  const out = [];
  for (const code of codes) {
    out.push(await bcrypt.hash(code, 10));
  }
  return out;
}

export async function verifyBackupCode(plainCode, hashedCodes) {
  for (let i = 0; i < hashedCodes.length; i++) {
    if (await bcrypt.compare(plainCode, hashedCodes[i])) {
      return i;
    }
  }
  return -1;
}
