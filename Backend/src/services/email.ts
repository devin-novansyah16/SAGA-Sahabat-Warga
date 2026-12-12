import nodemailer from 'nodemailer';

type MailInput = { to: string; subject: string; text: string; html: string };

export async function sendSystemEmail(input: MailInput): Promise<void> {
  const host = process.env.SMTP_HOST;
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;

  if (!host || !user || !pass) {
    if (process.env.NODE_ENV === 'production') throw new Error('SMTP belum dikonfigurasi.');
    console.info(`\n[EMAIL LOKAL] Untuk: ${input.to}\nSubjek: ${input.subject}\n${input.text}\n`);
    return;
  }

  const port = Number(process.env.SMTP_PORT || 587);
  const transporter = nodemailer.createTransport({ host, port, secure: process.env.SMTP_SECURE === 'true', auth: { user, pass } });
  await transporter.sendMail({
    from: process.env.EMAIL_FROM || user,
    to: input.to,
    subject: input.subject,
    text: input.text,
    html: input.html,
  });
}
