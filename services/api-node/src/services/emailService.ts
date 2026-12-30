import nodemailer from "nodemailer";
import { NodeApiConfig } from "../config/env.js";
import { ServiceUnavailableError } from "../utils/errors.js";

export interface ContactNotificationInput {
  sender_name: string;
  sender_email: string;
  subject: string;
  message: string;
  language: string;
}

export interface EmailService {
  readonly isConfigured: boolean;
  sendContactNotification(input: ContactNotificationInput): Promise<void>;
}

export interface MailTransporter {
  sendMail(mailOptions: {
    from: string;
    to: string;
    replyTo: string;
    subject: string;
    text: string;
  }): Promise<{ accepted?: unknown[]; rejected?: unknown[] }>;
}

/**
 * Server-side SMTP email service for public website contact submissions.
 * Never pretends delivery succeeded when SMTP is unconfigured, fails, or rejects recipients.
 */
export class SmtpEmailService implements EmailService {
  constructor(
    private readonly cfg: NodeApiConfig,
    private readonly transporterFactory?: () => MailTransporter,
  ) {}

  get isConfigured(): boolean {
    return Boolean(this.cfg.smtpHost && this.cfg.smtpFromEmail && this.cfg.contactAdminEmail);
  }

  async sendContactNotification(input: ContactNotificationInput): Promise<void> {
    if (!this.isConfigured) {
      throw new ServiceUnavailableError(
        "EMAIL_NOT_CONFIGURED",
        "Email delivery service is not currently configured.",
      );
    }

    const transporter: MailTransporter = this.transporterFactory
      ? this.transporterFactory()
      : nodemailer.createTransport({
          host: this.cfg.smtpHost,
          port: this.cfg.smtpPort,
          secure: this.cfg.smtpPort === 465,
          requireTLS: this.cfg.smtpUseTls && this.cfg.smtpPort !== 465,
          auth:
            this.cfg.smtpUsername && this.cfg.smtpPassword
              ? { user: this.cfg.smtpUsername, pass: this.cfg.smtpPassword }
              : undefined,
          connectionTimeout: 15000,
          greetingTimeout: 15000,
          socketTimeout: 15000,
        });

    let info: { accepted?: unknown[]; rejected?: unknown[] };
    try {
      info = await transporter.sendMail({
        from: this.cfg.smtpFromEmail,
        to: this.cfg.contactAdminEmail,
        replyTo: input.sender_email,
        subject: `[CropDoctor AI Contact] ${input.subject}`,
        text:
          `Name: ${input.sender_name}\n` +
          `Email: ${input.sender_email}\n` +
          `Language: ${input.language}\n` +
          `Subject: ${input.subject}\n\n` +
          `${input.message}\n`,
      });
    } catch {
      throw new ServiceUnavailableError(
        "EMAIL_DELIVERY_FAILED",
        "Unable to accept your message for delivery right now. Please try again later.",
      );
    }

    const rejectedCount = Array.isArray(info?.rejected) ? info.rejected.length : 0;
    const acceptedCount = Array.isArray(info?.accepted) ? info.accepted.length : 0;
    if (rejectedCount > 0 || acceptedCount === 0) {
      throw new ServiceUnavailableError(
        "EMAIL_DELIVERY_FAILED",
        "Mail server did not accept the recipient for delivery.",
      );
    }
  }
}
