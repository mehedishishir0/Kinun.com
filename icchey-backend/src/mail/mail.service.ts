import { Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import nodemailer, { type Transporter } from "nodemailer";

interface SendOtpEmailInput {
  to: string;
  firstName: string;
  code: string;
  purpose: "verify-email" | "password-reset";
  expiresInMinutes: number;
}

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private readonly transporter: Transporter | null;
  private readonly fromAddress: string;
  private readonly isConfigured: boolean;

  constructor(private readonly config: ConfigService) {
    const host = this.config.get<string>("SMTP_HOST")?.trim();
    const port = Number(this.config.get<string>("SMTP_PORT") ?? 587);
    const user = this.config.get<string>("SMTP_USER")?.trim();
    const pass = this.config.get<string>("SMTP_PASS")?.trim();
    const secure = this.config.get<string>("SMTP_SECURE") === "true" || port === 465;

    this.fromAddress =
      this.config.get<string>("MAIL_FROM")?.trim() ||
      (user ? `Icchey <${user}>` : "Icchey <noreply@icchey.live>");

    if (host && user && pass) {
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: { user, pass },
      });
      this.isConfigured = true;
    } else {
      this.transporter = null;
      this.isConfigured = false;
      this.logger.warn(
        "SMTP is not configured (SMTP_HOST/SMTP_USER/SMTP_PASS missing). OTP emails will be logged in development mode only."
      );
    }
  }

  async sendOtpEmail(input: SendOtpEmailInput): Promise<void> {
    const isVerify = input.purpose === "verify-email";
    const subject = isVerify
      ? `${input.code} is your Icchey email verification code`
      : `${input.code} is your Icchey password reset code`;

    const heading = isVerify ? "Verify your email address" : "Reset your password";
    const bodyCopy = isVerify
      ? "Welcome to Icchey! Enter the 6-digit verification code below to activate your account."
      : "We received a request to reset your Icchey password. Use the 6-digit code below to continue.";

    const text = [
      `Hi ${input.firstName},`,
      "",
      bodyCopy,
      "",
      `Your OTP code: ${input.code}`,
      `This code expires in ${input.expiresInMinutes} minutes.`,
      "",
      "If you did not request this, you can safely ignore this email.",
      "— Icchey Team",
    ].join("\n");

    const html = `
      <div style="background:#FAF8F5;padding:32px 16px;font-family:Inter,Arial,sans-serif;color:#1F2937;">
        <div style="max-width:480px;margin:0 auto;background:#FFFFFF;border:1px solid #E7E5E4;padding:32px;">
          <div style="font-size:20px;font-weight:600;color:#0F172A;margin-bottom:4px;">Icchey</div>
          <div style="height:2px;width:40px;background:#C8A24A;margin-bottom:24px;"></div>
          <h1 style="font-size:20px;font-weight:600;color:#0F172A;margin:0 0 12px;">${heading}</h1>
          <p style="font-size:14px;line-height:1.6;margin:0 0 20px;color:#4B5563;">Hi ${input.firstName},</p>
          <p style="font-size:14px;line-height:1.6;margin:0 0 24px;color:#4B5563;">${bodyCopy}</p>
          <div style="background:#FAF8F5;border:1px solid #E7E5E4;padding:16px;text-align:center;margin-bottom:20px;">
            <span style="font-size:30px;font-weight:600;letter-spacing:8px;color:#0F172A;font-variant-numeric:tabular-nums;">${input.code}</span>
          </div>
          <p style="font-size:12px;line-height:1.5;margin:0 0 16px;color:#6B7280;">
            This code expires in <strong>${input.expiresInMinutes} minutes</strong>. Never share this code with anyone.
          </p>
          <p style="font-size:12px;line-height:1.5;margin:0;color:#6B7280;">
            If you did not request this, you can safely ignore this email.
          </p>
        </div>
      </div>
    `;

    if (!this.isConfigured || !this.transporter) {
      if (this.config.get<string>("NODE_ENV") !== "production") {
        this.logger.log(
          `[DEV MAIL] To: ${input.to} | Purpose: ${input.purpose} | OTP: ${input.code}`
        );
      } else {
        this.logger.error(
          `Cannot send ${input.purpose} email to ${input.to}: SMTP is not configured.`
        );
      }
      return;
    }

    await this.transporter.sendMail({
      from: this.fromAddress,
      to: input.to,
      subject,
      text,
      html,
    });
  }
}
