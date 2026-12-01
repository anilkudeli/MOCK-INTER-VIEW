import nodemailer from 'nodemailer';

export class EmailService {
  constructor(env, logger) {
    this.env = env;
    this.logger = logger;
    this.captured = [];
  }

  async send({ to, subject, text }) {
    if (this.env.NODE_ENV === 'test') {
      this.captured.push({ to, subject, text });
      return { delivered: false, mode: 'captured', messageId: null };
    }
    if (!this.env.SMTP_HOST) {
      this.logger.warn({ to: to ? '[redacted]' : null }, 'Email not sent because SMTP is not configured');
      return { delivered: false, mode: 'not_configured', messageId: null };
    }
    const transporter = nodemailer.createTransport({
      host: this.env.SMTP_HOST,
      port: this.env.SMTP_PORT,
      secure: this.env.SMTP_SECURE,
      auth: this.env.SMTP_USER ? { user: this.env.SMTP_USER, pass: this.env.SMTP_PASSWORD } : undefined
    });
    const info = await transporter.sendMail({ from: this.env.EMAIL_FROM || 'no-reply@mockmate.local', to, subject, text });
    return { delivered: true, mode: 'smtp', messageId: info.messageId };
  }
}
