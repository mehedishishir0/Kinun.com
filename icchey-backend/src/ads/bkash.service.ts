import {
  BadGatewayException,
  Injectable,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

interface BkashTokenResponse {
  id_token?: string;
  token_type?: string;
  expires_in?: number;
  refresh_token?: string;
  statusCode?: string;
  statusMessage?: string;
}

export interface BkashCreatePaymentResponse {
  paymentID?: string;
  bkashURL?: string;
  callbackURL?: string;
  successCallbackURL?: string;
  failureCallbackURL?: string;
  cancelledCallbackURL?: string;
  amount?: string;
  intent?: string;
  currency?: string;
  paymentCreateTime?: string;
  transactionStatus?: string;
  merchantInvoiceNumber?: string;
  statusCode?: string;
  statusMessage?: string;
}

export interface BkashExecutePaymentResponse {
  paymentID?: string;
  trxID?: string;
  transactionStatus?: string;
  amount?: string;
  currency?: string;
  intent?: string;
  merchantInvoiceNumber?: string;
  customerMsisdn?: string;
  payerAccount?: string;
  paymentExecuteTime?: string;
  statusCode?: string;
  statusMessage?: string;
}

export interface BkashQueryPaymentResponse {
  paymentID?: string;
  trxID?: string;
  transactionStatus?: string;
  amount?: string;
  currency?: string;
  customerMsisdn?: string;
  payerAccount?: string;
  merchantInvoice?: string;
  statusCode?: string;
  statusMessage?: string;
}

export interface BkashRefundResponse {
  originalTrxID?: string;
  refundTrxID?: string;
  transactionStatus?: string;
  amount?: string;
  currency?: string;
  charge?: string;
  completedTime?: string;
  statusCode?: string;
  statusMessage?: string;
}

@Injectable()
export class BkashService {
  private readonly logger = new Logger(BkashService.name);
  private cachedToken: string | null = null;
  private tokenExpiresAtMs = 0;

  constructor(private readonly config: ConfigService) {}

  private getConfig() {
    const baseUrl = (
      this.config.get<string>("BKASH_BASE_URL") ??
      "https://tokenized.sandbox.bka.sh/v1.2.0-beta"
    ).replace(/\/$/, "");
    const username = this.config.get<string>("BKASH_USERNAME")?.trim() ?? "";
    const password = this.config.get<string>("BKASH_PASSWORD")?.trim() ?? "";
    const appKey = this.config.get<string>("BKASH_APP_KEY")?.trim() ?? "";
    const appSecret = this.config.get<string>("BKASH_APP_SECRET")?.trim() ?? "";
    const callbackUrl =
      this.config.get<string>("BKASH_CALLBACK_URL")?.trim() ||
      "http://localhost:3001/subscription/bkash-callback";

    if (!username || !password || !appKey || !appSecret) {
      throw new ServiceUnavailableException(
        "bKash payment credentials are not configured on the server."
      );
    }

    return { baseUrl, username, password, appKey, appSecret, callbackUrl };
  }

  getCallbackUrl(): string {
    return this.getConfig().callbackUrl;
  }

  private async getToken(forceRefresh = false): Promise<string> {
    if (
      !forceRefresh &&
      this.cachedToken &&
      Date.now() < this.tokenExpiresAtMs - 60_000
    ) {
      return this.cachedToken;
    }

    const { baseUrl, username, password, appKey, appSecret } = this.getConfig();
    const url = `${baseUrl}/tokenized/checkout/token/grant`;

    let response: Response;
    try {
      response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          username,
          password,
        },
        body: JSON.stringify({
          app_key: appKey,
          app_secret: appSecret,
        }),
      });
    } catch (err) {
      this.logger.error(
        `bKash token grant network error: ${(err as Error)?.message}`
      );
      throw new BadGatewayException(
        "Could not connect to bKash gateway. Please try again."
      );
    }

    const data = (await response.json().catch(() => ({}))) as BkashTokenResponse;

    if (!response.ok || !data.id_token) {
      this.logger.warn(
        `bKash token grant failed: status=${response.status} code=${data.statusCode ?? "n/a"} msg=${data.statusMessage ?? "n/a"}`
      );
      throw new BadGatewayException(
        data.statusMessage || "Failed to authenticate with bKash gateway."
      );
    }

    const ttlSeconds = Math.max(120, Number(data.expires_in ?? 3600));
    this.cachedToken = data.id_token;
    this.tokenExpiresAtMs = Date.now() + ttlSeconds * 1000;
    return data.id_token;
  }

  private async authedPost<T>(
    path: string,
    payload: Record<string, unknown>,
    retried = false
  ): Promise<T> {
    const { baseUrl, appKey } = this.getConfig();
    const token = await this.getToken(retried);

    let response: Response;
    try {
      response = await fetch(`${baseUrl}${path}`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          Authorization: token,
          "X-App-Key": appKey,
        },
        body: JSON.stringify(payload),
      });
    } catch (err) {
      this.logger.error(
        `bKash POST ${path} network error: ${(err as Error)?.message}`
      );
      throw new BadGatewayException(
        "Network error while communicating with bKash gateway."
      );
    }

    if (response.status === 401 && !retried) {
      return this.authedPost<T>(path, payload, true);
    }

    const data = (await response.json().catch(() => ({}))) as T;
    if (!response.ok) {
      const errMsg =
        (data as { statusMessage?: string })?.statusMessage ||
        `bKash request failed (${response.status}).`;
      this.logger.warn(`bKash POST ${path} failed: ${errMsg}`);
      throw new BadGatewayException(errMsg);
    }

    return data;
  }

  async createPayment(params: {
    amount: number;
    invoiceNumber: string;
    payerReference: string;
    callbackUrl?: string;
  }): Promise<BkashCreatePaymentResponse> {
    const callbackURL = params.callbackUrl || this.getCallbackUrl();
    const data = await this.authedPost<BkashCreatePaymentResponse>(
      "/tokenized/checkout/create",
      {
        mode: "0011",
        payerReference: params.payerReference.slice(0, 255) || "1",
        callbackURL,
        amount: params.amount.toFixed(2),
        currency: "BDT",
        intent: "sale",
        merchantInvoiceNumber: params.invoiceNumber,
      }
    );

    if (!data.paymentID || !data.bkashURL) {
      throw new BadGatewayException(
        data.statusMessage || "bKash did not return a valid checkout URL."
      );
    }

    return data;
  }

  async executePayment(paymentID: string): Promise<BkashExecutePaymentResponse> {
    return this.authedPost<BkashExecutePaymentResponse>(
      "/tokenized/checkout/execute",
      { paymentID }
    );
  }

  async queryPayment(paymentID: string): Promise<BkashQueryPaymentResponse> {
    return this.authedPost<BkashQueryPaymentResponse>(
      "/tokenized/checkout/payment/status",
      { paymentID }
    );
  }

  async refundPayment(params: {
    paymentID: string;
    trxID: string;
    amount: number;
    sku: string;
    reason: string;
  }): Promise<BkashRefundResponse> {
    const data = await this.authedPost<BkashRefundResponse>(
      "/tokenized/checkout/payment/refund",
      {
        paymentID: params.paymentID,
        trxID: params.trxID,
        amount: params.amount.toFixed(2),
        sku: params.sku.slice(0, 255) || "hero-ad-subscription",
        reason:
          params.reason.slice(0, 255) ||
          "Hero banner rejected by admin - auto refund",
      }
    );

    const isSuccess =
      data.transactionStatus === "Completed" ||
      (data.statusCode === "0000" && Boolean(data.refundTrxID));

    if (!isSuccess) {
      this.logger.warn(
        `bKash refund rejected: code=${data.statusCode ?? "n/a"} msg=${data.statusMessage ?? "n/a"} status=${data.transactionStatus ?? "n/a"}`
      );
      throw new BadGatewayException(
        data.statusMessage ||
          "bKash refund failed. Please check sandbox/merchant balance and permissions."
      );
    }

    return data;
  }
}
