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

interface SendSellerVerifiedEmailInput {
  to: string;
  firstName: string;
  storeName?: string | null;
}

interface SendSellerStatusEmailInput {
  to: string;
  firstName: string;
  storeName: string;
  status: "APPROVED" | "REJECTED" | "SUSPENDED";
  reason?: string | null;
}

interface SendFlashDealStatusEmailInput {
  to: string;
  firstName: string;
  storeName: string;
  campaignTitle: string;
  productTitle: string;
  status: "APPROVED" | "REJECTED";
  reason?: string | null;
}

interface SendProductFollowUpEmailInput {
  to: string;
  firstName: string;
  productTitle: string;
  productImage?: string | null;
  priceText?: string | null;
  productUrl: string;
  message: string;
  promoCode?: string | null;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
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

  async sendSellerVerifiedPendingEmail(
    input: SendSellerVerifiedEmailInput
  ): Promise<void> {
    const safeName = escapeHtml(input.firstName);
    const storeLabel = input.storeName?.trim() || "your store";
    const safeStore = escapeHtml(storeLabel);
    const subject = "Email verified — Your Icchey seller account is under review";

    const text = [
      `Congratulations ${input.firstName}!`,
      "",
      `Your email address has been successfully verified and your seller account for ${storeLabel} is now submitted for review.`,
      "",
      "Our admin team is reviewing your store details. Please wait a little while — you will receive another email as soon as your store is approved so you can start selling on Icchey.",
      "",
      "Thank you for joining Icchey!",
      "— Icchey Team",
    ].join("\n");

    const html = `
      <div style="background:#FAF8F5;padding:32px 16px;font-family:Inter,Arial,sans-serif;color:#1F2937;">
        <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E7E2D8;padding:32px;">
          <div style="font-size:20px;font-weight:600;color:#0F172A;margin-bottom:4px;">Icchey</div>
          <div style="height:2px;width:40px;background:#C8A24A;margin-bottom:24px;"></div>
          <div style="display:inline-block;background:#F5EEDB;color:#0F172A;font-size:11px;font-weight:600;padding:4px 10px;letter-spacing:0.04em;text-transform:uppercase;margin-bottom:14px;">
            Pending Admin Approval
          </div>
          <h1 style="font-size:20px;font-weight:600;color:#0F172A;margin:0 0 12px;">Congratulations, ${safeName}!</h1>
          <p style="font-size:14px;line-height:1.6;margin:0 0 14px;color:#4B5563;">
            Your seller email has been successfully verified and your store <strong>${safeStore}</strong> is now in our review queue.
          </p>
          <p style="font-size:14px;line-height:1.6;margin:0 0 20px;color:#4B5563;">
            Please wait a short while while our admin team reviews and approves your account. We will notify you by email the moment your dashboard is unlocked.
          </p>
          <div style="background:#FAF8F5;border:1px solid #E7E2D8;padding:14px 16px;font-size:12px;line-height:1.5;color:#4B5563;">
            Once approved, you will be able to add products, manage inventory, and start receiving orders on Icchey.
          </div>
          <p style="font-size:12px;line-height:1.5;margin:20px 0 0;color:#6B7280;">
            — Icchey Team
          </p>
        </div>
      </div>
    `;

    await this.dispatchEmail(input.to, subject, text, html, "seller-verified-pending");
  }

  async sendSellerStatusEmail(input: SendSellerStatusEmailInput): Promise<void> {
    const safeName = escapeHtml(input.firstName);
    const safeStore = escapeHtml(input.storeName);
    const sellerPortalUrl =
      this.config.get<string>("SELLER_PORTAL_URL")?.trim() ||
      "http://localhost:3001";

    if (input.status === "APPROVED") {
      const subject = "Congratulations! Your Icchey seller account is approved";
      const text = [
        `Congratulations ${input.firstName}!`,
        "",
        `Great news — our admin team has approved your store "${input.storeName}".`,
        "You now have full access to your Seller Dashboard to upload products, manage your store, and start receiving orders.",
        "",
        `Open your Seller Dashboard: ${sellerPortalUrl}`,
        "",
        "Welcome aboard!",
        "— Icchey Team",
      ].join("\n");

      const html = `
        <div style="background:#FAF8F5;padding:32px 16px;font-family:Inter,Arial,sans-serif;color:#1F2937;">
          <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E7E2D8;padding:32px;">
            <div style="font-size:20px;font-weight:600;color:#0F172A;margin-bottom:4px;">Icchey</div>
            <div style="height:2px;width:40px;background:#C8A24A;margin-bottom:24px;"></div>
            <div style="display:inline-block;background:#DCFCE7;color:#14532D;font-size:11px;font-weight:600;padding:4px 10px;letter-spacing:0.04em;text-transform:uppercase;margin-bottom:14px;">
              Approved
            </div>
            <h1 style="font-size:20px;font-weight:600;color:#0F172A;margin:0 0 12px;">Congratulations, ${safeName}!</h1>
            <p style="font-size:14px;line-height:1.6;margin:0 0 14px;color:#4B5563;">
              Our admin team has approved your store <strong>${safeStore}</strong>. Your Seller Dashboard is now fully unlocked!
            </p>
            <p style="font-size:14px;line-height:1.6;margin:0 0 24px;color:#4B5563;">
              You can now sign in, complete your store profile, add products, and start selling on Icchey.
            </p>
            <a href="${escapeHtml(sellerPortalUrl)}" style="display:inline-block;background:#0F172A;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:600;padding:12px 22px;">
              Open Seller Dashboard
            </a>
            <p style="font-size:12px;line-height:1.5;margin:24px 0 0;color:#6B7280;">
              — Icchey Team
            </p>
          </div>
        </div>
      `;

      await this.dispatchEmail(input.to, subject, text, html, "seller-approved");
      return;
    }

    const isRejected = input.status === "REJECTED";
    const subject = isRejected
      ? "Update on your Icchey seller application"
      : "Important notice: Your Icchey store has been suspended";
    const heading = isRejected
      ? "Your seller application was not approved"
      : "Your store has been suspended";
    const badgeBg = "#FEE2E2";
    const badgeColor = "#7F1D1D";
    const badgeText = isRejected ? "Rejected" : "Suspended";
    const reasonBlock = input.reason?.trim()
      ? `<div style="background:#FAF8F5;border:1px solid #E7E2D8;padding:12px 14px;font-size:13px;line-height:1.5;color:#1F2937;margin-bottom:18px;"><strong>Reason:</strong> ${escapeHtml(input.reason.trim())}</div>`
      : "";

    const text = [
      `Hi ${input.firstName},`,
      "",
      isRejected
        ? `We reviewed your seller application for "${input.storeName}" and could not approve it at this time.`
        : `Your store "${input.storeName}" has been temporarily suspended by our admin team.`,
      input.reason?.trim() ? `Reason: ${input.reason.trim()}` : "",
      "",
      "Please contact Icchey support if you have questions.",
      "— Icchey Team",
    ]
      .filter(Boolean)
      .join("\n");

    const html = `
      <div style="background:#FAF8F5;padding:32px 16px;font-family:Inter,Arial,sans-serif;color:#1F2937;">
        <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E7E2D8;padding:32px;">
          <div style="font-size:20px;font-weight:600;color:#0F172A;margin-bottom:4px;">Icchey</div>
          <div style="height:2px;width:40px;background:#C8A24A;margin-bottom:24px;"></div>
          <div style="display:inline-block;background:${badgeBg};color:${badgeColor};font-size:11px;font-weight:600;padding:4px 10px;letter-spacing:0.04em;text-transform:uppercase;margin-bottom:14px;">
            ${badgeText}
          </div>
          <h1 style="font-size:20px;font-weight:600;color:#0F172A;margin:0 0 12px;">${heading}</h1>
          <p style="font-size:14px;line-height:1.6;margin:0 0 16px;color:#4B5563;">
            Hi ${safeName}, ${
              isRejected
                ? `we reviewed your application for <strong>${safeStore}</strong> and could not approve it at this time.`
                : `your store <strong>${safeStore}</strong> has been suspended by our admin team.`
            }
          </p>
          ${reasonBlock}
          <p style="font-size:12px;line-height:1.5;margin:16px 0 0;color:#6B7280;">
            If you have any questions, please contact Icchey support. — Icchey Team
          </p>
        </div>
      </div>
    `;

    await this.dispatchEmail(
      input.to,
      subject,
      text,
      html,
      isRejected ? "seller-rejected" : "seller-suspended"
    );
  }

  async sendFlashDealStatusEmail(
    input: SendFlashDealStatusEmailInput
  ): Promise<void> {
    const safeName = escapeHtml(input.firstName);
    const safeProduct = escapeHtml(input.productTitle);
    const safeCampaign = escapeHtml(input.campaignTitle);
    const isApproved = input.status === "APPROVED";

    const subject = isApproved
      ? `Approved: "${input.productTitle}" is selected for ${input.campaignTitle}`
      : `Update: Flash deal submission for "${input.productTitle}"`;

    const badgeBg = isApproved ? "#DCFCE7" : "#FEE2E2";
    const badgeColor = isApproved ? "#14532D" : "#7F1D1D";
    const badgeLabel = isApproved ? "Approved" : "Rejected";
    const reasonBlock =
      !isApproved && input.reason?.trim()
        ? `<div style="background:#FAF8F5;border:1px solid #E7E2D8;padding:12px 14px;font-size:13px;line-height:1.5;color:#1F2937;margin-bottom:16px;"><strong>Reason:</strong> ${escapeHtml(input.reason.trim())}</div>`
        : "";

    const text = [
      `Hi ${input.firstName},`,
      "",
      isApproved
        ? `Great news! Your product "${input.productTitle}" for ${input.storeName} has been approved for the Flash Deals campaign "${input.campaignTitle}".`
        : `Your Flash Deals submission for "${input.productTitle}" in "${input.campaignTitle}" was not approved.`,
      !isApproved && input.reason?.trim() ? `Reason: ${input.reason.trim()}` : "",
      "",
      "— Icchey Team",
    ]
      .filter(Boolean)
      .join("\n");

    const html = `
      <div style="background:#FAF8F5;padding:32px 16px;font-family:Inter,Arial,sans-serif;color:#1F2937;">
        <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E7E2D8;padding:32px;">
          <div style="font-size:20px;font-weight:600;color:#0F172A;margin-bottom:4px;">Icchey</div>
          <div style="height:2px;width:40px;background:#C8A24A;margin-bottom:24px;"></div>
          <div style="display:inline-block;background:${badgeBg};color:${badgeColor};font-size:11px;font-weight:600;padding:4px 10px;letter-spacing:0.04em;text-transform:uppercase;margin-bottom:14px;">
            Flash Deal · ${badgeLabel}
          </div>
          <h1 style="font-size:19px;font-weight:600;color:#0F172A;margin:0 0 12px;">
            ${isApproved ? "Your product is in Flash Deals!" : "Flash Deal Submission Update"}
          </h1>
          <p style="font-size:14px;line-height:1.6;margin:0 0 14px;color:#4B5563;">
            Hi ${safeName}, ${
              isApproved
                ? `your product <strong>${safeProduct}</strong> has been approved for <strong>${safeCampaign}</strong>.`
                : `your submission for <strong>${safeProduct}</strong> in <strong>${safeCampaign}</strong> was not approved.`
            }
          </p>
          ${reasonBlock}
          <p style="font-size:12px;line-height:1.5;margin:16px 0 0;color:#6B7280;">— Icchey Team</p>
        </div>
      </div>
    `;

    await this.dispatchEmail(
      input.to,
      subject,
      text,
      html,
      isApproved ? "flash-deal-approved" : "flash-deal-rejected"
    );
  }

  async sendProductFollowUpEmail(
    input: SendProductFollowUpEmailInput
  ): Promise<void> {
    const safeName = escapeHtml(input.firstName || "there");
    const safeTitle = escapeHtml(input.productTitle);
    const safeMessage = escapeHtml(input.message.trim()).replace(/\n/g, "<br/>");
    const safeUrl = escapeHtml(input.productUrl);
    const safePromo = input.promoCode?.trim()
      ? escapeHtml(input.promoCode.trim().toUpperCase())
      : null;
    const safePrice = input.priceText?.trim()
      ? escapeHtml(input.priceText.trim())
      : null;
    const safeImage =
      input.productImage?.trim() && /^https?:\/\//i.test(input.productImage.trim())
        ? escapeHtml(input.productImage.trim())
        : null;

    const subject = safePromo
      ? `Special offer for you on ${input.productTitle}`
      : `Still thinking about ${input.productTitle}?`;

    const text = [
      `Hi ${input.firstName || "there"},`,
      "",
      input.message.trim(),
      "",
      `Product: ${input.productTitle}`,
      input.priceText ? `Price: ${input.priceText}` : "",
      safePromo ? `Promo Code: ${input.promoCode!.trim().toUpperCase()}` : "",
      `View Product: ${input.productUrl}`,
      "",
      "— Icchey Team",
    ]
      .filter(Boolean)
      .join("\n");

    const imageBlock = safeImage
      ? `<td style="width:92px;vertical-align:top;padding-right:14px;">
           <img src="${safeImage}" alt="${safeTitle}" style="width:92px;height:72px;object-fit:cover;display:block;border:1px solid #E7E5E4;" />
         </td>`
      : "";

    const promoBlock = safePromo
      ? `<div style="margin:18px 0;padding:12px 14px;background:#F5EEDB;border:1px solid #C8A24A;">
           <div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#0F172A;">Exclusive Promo Code</div>
           <div style="font-size:18px;font-weight:600;letter-spacing:2px;color:#0F172A;margin-top:4px;font-variant-numeric:tabular-nums;">${safePromo}</div>
         </div>`
      : "";

    const html = `
      <div style="background:#FAF8F5;padding:32px 16px;font-family:Inter,Arial,sans-serif;color:#1F2937;">
        <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E7E5E4;padding:32px;">
          <div style="font-size:20px;font-weight:600;color:#0F172A;margin-bottom:4px;">Icchey</div>
          <div style="height:2px;width:40px;background:#C8A24A;margin-bottom:24px;"></div>
          <p style="font-size:14px;line-height:1.6;margin:0 0 12px;color:#1F2937;">Hi ${safeName},</p>
          <p style="font-size:14px;line-height:1.65;margin:0 0 20px;color:#4B5563;">${safeMessage}</p>
          <table style="width:100%;border-collapse:collapse;border:1px solid #E7E5E4;background:#FAF8F5;margin-bottom:18px;">
            <tr>
              <td style="padding:12px;">
                <table style="width:100%;border-collapse:collapse;">
                  <tr>
                    ${imageBlock}
                    <td style="vertical-align:middle;">
                      <div style="font-size:14px;font-weight:600;color:#0F172A;line-height:1.4;">${safeTitle}</div>
                      ${safePrice ? `<div style="font-size:14px;font-weight:600;color:#0F172A;margin-top:6px;font-variant-numeric:tabular-nums;">${safePrice}</div>` : ""}
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
          ${promoBlock}
          <a href="${safeUrl}" style="display:inline-block;background:#0F172A;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:600;padding:11px 22px;">
            View Product
          </a>
          <p style="font-size:11px;line-height:1.5;margin:24px 0 0;color:#6B7280;">
            You received this personalized offer from the Icchey team. — Icchey
          </p>
        </div>
      </div>
    `;

    await this.dispatchEmail(
      input.to,
      subject,
      text,
      html,
      "product-follow-up"
    );
  }

  async sendCartRecoveryEmail(input: {
    to: string;
    firstName: string;
    items: Array<{
      title: string;
      image: string | null;
      qty: number;
      priceText: string;
    }>;
    totalText: string;
    cartUrl: string;
    message: string;
    promoCode?: string | null;
  }): Promise<void> {
    const safeName = escapeHtml(input.firstName || "there");
    const safeMessage = escapeHtml(input.message);
    const safeTotal = escapeHtml(input.totalText);
    const safeUrl = escapeHtml(input.cartUrl);
    const safePromo = input.promoCode
      ? escapeHtml(input.promoCode.trim().toUpperCase())
      : "";

    const subject = safePromo
      ? `Complete your cart & save with ${safePromo} — Icchey`
      : `You left items in your cart — Icchey`;

    const text = [
      `Hi ${input.firstName || "there"},`,
      ``,
      input.message,
      ``,
      ...input.items.slice(0, 4).map((i) => `- ${i.title} × ${i.qty} (${i.priceText})`),
      `Total: ${input.totalText}`,
      safePromo ? `Promo Code: ${safePromo}` : "",
      `Complete your order: ${input.cartUrl}`,
    ]
      .filter(Boolean)
      .join("\n");

    const rowsHtml = input.items
      .slice(0, 4)
      .map((item) => {
        const safeTitle = escapeHtml(item.title);
        const safeImg = item.image ? escapeHtml(item.image) : "";
        return `
          <tr>
            <td style="padding:10px 0;border-bottom:1px solid #E7E5E4;">
              <table style="width:100%;border-collapse:collapse;">
                <tr>
                  ${
                    safeImg
                      ? `<td style="width:60px;padding-right:12px;vertical-align:middle;"><img src="${safeImg}" alt="${safeTitle}" style="width:52px;height:52px;object-fit:cover;display:block;border:1px solid #E7E5E4;" /></td>`
                      : ""
                  }
                  <td style="vertical-align:middle;">
                    <div style="font-size:13px;font-weight:600;color:#0F172A;">${safeTitle}</div>
                    <div style="font-size:12px;color:#6B7280;margin-top:2px;">Qty: ${item.qty}</div>
                  </td>
                  <td style="vertical-align:middle;text-align:right;font-size:13px;font-weight:600;color:#0F172A;white-space:nowrap;">
                    ${escapeHtml(item.priceText)}
                  </td>
                </tr>
              </table>
            </td>
          </tr>
        `;
      })
      .join("");

    const promoBlock = safePromo
      ? `<div style="margin:18px 0;padding:12px 14px;background:#F5EEDB;border:1px solid #C8A24A;">
           <div style="font-size:11px;font-weight:600;text-transform:uppercase;letter-spacing:0.06em;color:#0F172A;">Special Cart Discount</div>
           <div style="font-size:18px;font-weight:600;letter-spacing:2px;color:#0F172A;margin-top:4px;font-variant-numeric:tabular-nums;">${safePromo}</div>
         </div>`
      : "";

    const html = `
      <div style="background:#FAF8F5;padding:32px 16px;font-family:Inter,Arial,sans-serif;color:#1F2937;">
        <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E7E5E4;padding:32px;">
          <div style="font-size:20px;font-weight:600;color:#0F172A;margin-bottom:4px;">Icchey</div>
          <div style="height:2px;width:40px;background:#C8A24A;margin-bottom:24px;"></div>
          <p style="font-size:14px;line-height:1.6;margin:0 0 12px;color:#1F2937;">Hi ${safeName},</p>
          <p style="font-size:14px;line-height:1.65;margin:0 0 18px;color:#4B5563;">${safeMessage}</p>
          <table style="width:100%;border-collapse:collapse;margin-bottom:14px;">${rowsHtml}</table>
          <div style="text-align:right;font-size:14px;font-weight:600;color:#0F172A;margin-bottom:18px;">
            Estimated Total: ${safeTotal}
          </div>
          ${promoBlock}
          <a href="${safeUrl}" style="display:inline-block;background:#0F172A;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:600;padding:11px 22px;">
            Return to Cart
          </a>
          <p style="font-size:11px;line-height:1.5;margin:24px 0 0;color:#6B7280;">
            Items in your cart are not reserved and may sell out. — Icchey
          </p>
        </div>
      </div>
    `;

    await this.dispatchEmail(input.to, subject, text, html, "cart-recovery");
  }

  async sendWishlistAlertEmail(input: {
    to: string;
    firstName: string;
    kind: "PRICE_DROP" | "BACK_IN_STOCK";
    productTitle: string;
    productImage: string | null;
    productUrl: string;
    priceText: string;
    oldPriceText?: string | null;
  }): Promise<void> {
    const safeName = escapeHtml(input.firstName || "there");
    const safeTitle = escapeHtml(input.productTitle);
    const safeUrl = escapeHtml(input.productUrl);
    const safeImg = input.productImage ? escapeHtml(input.productImage) : "";
    const safePrice = escapeHtml(input.priceText);
    const safeOld = input.oldPriceText ? escapeHtml(input.oldPriceText) : "";

    const isPriceDrop = input.kind === "PRICE_DROP";
    const subject = isPriceDrop
      ? `Price drop on ${input.productTitle} — Icchey`
      : `Back in stock: ${input.productTitle} — Icchey`;
    const heading = isPriceDrop
      ? "A product on your wishlist just dropped in price!"
      : "Good news — an item on your wishlist is back in stock!";

    const text = [
      `Hi ${input.firstName || "there"},`,
      ``,
      heading,
      `${input.productTitle}`,
      isPriceDrop && input.oldPriceText
        ? `Now ${input.priceText} (was ${input.oldPriceText})`
        : `Price: ${input.priceText}`,
      `View product: ${input.productUrl}`,
    ].join("\n");

    const html = `
      <div style="background:#FAF8F5;padding:32px 16px;font-family:Inter,Arial,sans-serif;color:#1F2937;">
        <div style="max-width:520px;margin:0 auto;background:#FFFFFF;border:1px solid #E7E5E4;padding:32px;">
          <div style="font-size:20px;font-weight:600;color:#0F172A;margin-bottom:4px;">Icchey</div>
          <div style="height:2px;width:40px;background:#C8A24A;margin-bottom:24px;"></div>
          <p style="font-size:14px;line-height:1.6;margin:0 0 10px;color:#1F2937;">Hi ${safeName},</p>
          <p style="font-size:14px;line-height:1.6;margin:0 0 18px;color:#4B5563;">${escapeHtml(heading)}</p>
          <table style="width:100%;border-collapse:collapse;border:1px solid #E7E5E4;background:#FAF8F5;margin-bottom:20px;">
            <tr>
              <td style="padding:12px;">
                <table style="width:100%;border-collapse:collapse;">
                  <tr>
                    ${
                      safeImg
                        ? `<td style="width:88px;padding-right:14px;vertical-align:top;"><img src="${safeImg}" alt="${safeTitle}" style="width:80px;height:68px;object-fit:cover;display:block;border:1px solid #E7E5E4;" /></td>`
                        : ""
                    }
                    <td style="vertical-align:middle;">
                      <div style="font-size:14px;font-weight:600;color:#0F172A;line-height:1.4;">${safeTitle}</div>
                      <div style="margin-top:6px;font-variant-numeric:tabular-nums;">
                        <span style="font-size:15px;font-weight:700;color:#0F172A;">${safePrice}</span>
                        ${
                          isPriceDrop && safeOld
                            ? `<span style="font-size:12px;color:#6B7280;text-decoration:line-through;margin-left:8px;">${safeOld}</span>`
                            : ""
                        }
                      </div>
                    </td>
                  </tr>
                </table>
              </td>
            </tr>
          </table>
          <a href="${safeUrl}" style="display:inline-block;background:#0F172A;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:600;padding:11px 22px;">
            ${isPriceDrop ? "Grab This Deal" : "Order Now"}
          </a>
          <p style="font-size:11px;line-height:1.5;margin:24px 0 0;color:#6B7280;">
            You received this alert because this item is in your Icchey wishlist.
          </p>
        </div>
      </div>
    `;

    await this.dispatchEmail(
      input.to,
      subject,
      text,
      html,
      isPriceDrop ? "wishlist-price-drop" : "wishlist-back-in-stock"
    );
  }

  private async dispatchEmail(
    to: string,
    subject: string,
    text: string,
    html: string,
    tag: string
  ): Promise<void> {
    if (!this.isConfigured || !this.transporter) {
      if (this.config.get<string>("NODE_ENV") !== "production") {
        this.logger.log(`[DEV MAIL] (${tag}) To: ${to} | Subject: ${subject}`);
      } else {
        this.logger.error(
          `Cannot send ${tag} email to ${to}: SMTP is not configured.`
        );
      }
      return;
    }

    await this.transporter.sendMail({
      from: this.fromAddress,
      to,
      subject,
      text,
      html,
    });
  }
}
