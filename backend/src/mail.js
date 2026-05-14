import nodemailer from 'nodemailer';

let transporter = null;

function buildTransporter() {
  const host = process.env.SMTP_HOST;
  if (!host) return null;

  return nodemailer.createTransport({
    host,
    port: Number(process.env.SMTP_PORT || 587),
    secure: false,
    auth: process.env.SMTP_USER ? {
      user: process.env.SMTP_USER,
      pass: process.env.SMTP_PASS
    } : undefined
  });
}

export async function sendOtpEmail({ to, code }) {
  transporter = transporter || buildTransporter();
  const subject = 'Your MFA verification code';
  const text = `Your one-time verification code is ${code}. It expires in 5 minutes.`;

  if (!transporter) {
    console.log(`[DEV EMAIL] To: ${to} | OTP: ${code}`);
    return { sent: false, devMode: true };
  }

  await transporter.sendMail({
    from: process.env.SMTP_FROM || 'no-reply@example.com',
    to,
    subject,
    text
  });

  return { sent: true, devMode: false };
}
