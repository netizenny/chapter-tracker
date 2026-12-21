import nodemailer from 'nodemailer';
import { Resend } from 'resend';

export type MailMessage = {
  to: string;
  subject: string;
  text: string;
  html?: string;
  headers?: Record<string, string>;
};

export type Mailer = {
  provider: 'gmail' | 'resend';
  send(msg: MailMessage): Promise<void>;
};

/**
 * Selects Gmail SMTP (preferred when GMAIL_USER + GMAIL_APP_PASSWORD are set)
 * or falls back to Resend (RESEND_API_KEY + RESEND_FROM).
 */
export function createMailer(env: Record<string, string | undefined> = process.env): Mailer | null {
  if (env.GMAIL_USER && env.GMAIL_APP_PASSWORD) {
    const transport = nodemailer.createTransport({
      service: 'gmail',
      auth: { user: env.GMAIL_USER, pass: env.GMAIL_APP_PASSWORD },
    });
    const from = env.MAIL_FROM || `Chapter Tracker <${env.GMAIL_USER}>`;
    return {
      provider: 'gmail',
      async send(msg) {
        await transport.sendMail({
          from,
          to: msg.to,
          subject: msg.subject,
          text: msg.text,
          html: msg.html,
          headers: msg.headers,
        });
      },
    };
  }

  if (env.RESEND_API_KEY && env.RESEND_FROM) {
    const resend = new Resend(env.RESEND_API_KEY);
    const from = env.RESEND_FROM;
    return {
      provider: 'resend',
      async send(msg) {
        const res = await resend.emails.send({
          from,
          to: msg.to,
          subject: msg.subject,
          text: msg.text,
          html: msg.html,
          headers: msg.headers,
        });
        if (res.error) throw new Error(res.error.message);
      },
    };
  }

  return null;
}
