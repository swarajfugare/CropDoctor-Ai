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

/**
 * Server-side SMTP email service for public website contact submissions.
 * Never pretends delivery succeeded when SMTP is unconfigured or fails.
 */
export class SmtpEmailService implements EmailService {
  constructor(private readonly cfg: NodeApiConfig) {}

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

    const transporter = nodemailer.createTransport({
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

    try {
      await transporter.sendMail({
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
        "Unable to deliver your message right now. Please try again later.",
      );
    }
  }
}
