import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  Req,
  UseGuards,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { Role } from "@prisma/client";
import type { Request } from "express";
import type { JwtPayload } from "../auth/interfaces/auth.interface";
import {
  getAccessCookieName,
  LEGACY_ACCESS_COOKIE_NAME,
} from "../auth/token.service";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import {
  UpdateIncompleteCheckoutDto,
  UpsertIncompleteCheckoutDto,
} from "./dto/incomplete-checkout.dto";
import { SendCartReminderDto } from "./dto/send-cart-reminder.dto";
import { SendFollowUpDto } from "./dto/send-follow-up.dto";
import { InsightsService } from "./insights.service";

@Controller()
export class InsightsController {
  constructor(
    private readonly insightsService: InsightsService,
    private readonly jwtService: JwtService,
    private readonly config: ConfigService
  ) {}

  @Post("products/:slugOrId/view")
  @HttpCode(HttpStatus.OK)
  async trackView(
    @Param("slugOrId") slugOrId: string,
    @Req() request: Request
  ) {
    const customerId = await this.resolveOptionalCustomerId(request);
    const clientKey =
      (request.headers["x-forwarded-for"] as string | undefined)
        ?.split(",")[0]
        ?.trim() ||
      request.ip ||
      "guest";

    return this.insightsService.trackProductView(slugOrId, customerId, clientKey);
  }

  @Get("admin/insights/products")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async getMostViewedProducts(@Query("limit") limit?: string) {
    const products = await this.insightsService.getMostViewedProducts(
      limit ? Number(limit) : 30
    );
    return { products };
  }

  @Get("admin/insights/customers")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async getInterestedCustomers(
    @Query("minViews") minViews?: string,
    @Query("hideOrdered") hideOrdered?: string,
    @Query("limit") limit?: string
  ) {
    const customers = await this.insightsService.getInterestedCustomers({
      minViews: minViews ? Number(minViews) : 1,
      hideOrdered: hideOrdered === "true",
      limit: limit ? Number(limit) : 50,
    });
    return { customers };
  }

  @Post("admin/insights/follow-up")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async sendFollowUp(@Body() dto: SendFollowUpDto) {
    return this.insightsService.sendFollowUp(dto);
  }

  // ==================== ABANDONED CARTS ====================

  @Get("admin/insights/abandoned-carts")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async getAbandonedCarts(
    @Query("minHours") minHours?: string,
    @Query("limit") limit?: string
  ) {
    const carts = await this.insightsService.getAbandonedCarts({
      minHours: minHours !== undefined ? Number(minHours) : 1,
      limit: limit ? Number(limit) : 50,
    });
    return { carts };
  }

  @Post("admin/insights/abandoned-carts/follow-up")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async sendCartReminder(@Body() dto: SendCartReminderDto) {
    return this.insightsService.sendCartReminder(dto);
  }

  // ==================== INCOMPLETE CHECKOUTS ====================

  @Post("checkout/incomplete")
  @HttpCode(HttpStatus.OK)
  async upsertIncompleteCheckout(
    @Body() dto: UpsertIncompleteCheckoutDto,
    @Req() request: Request
  ) {
    const customerId = await this.resolveOptionalCustomerId(request);
    return this.insightsService.upsertIncompleteCheckout(dto, customerId);
  }

  @Get("admin/insights/incomplete-checkouts")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async listIncompleteCheckouts(
    @Query("status") status?: string,
    @Query("limit") limit?: string
  ) {
    return this.insightsService.listIncompleteCheckouts({
      status,
      limit: limit ? Number(limit) : 60,
    });
  }

  @Patch("admin/insights/incomplete-checkouts/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async updateIncompleteCheckout(
    @Param("id") id: string,
    @Body() dto: UpdateIncompleteCheckoutDto
  ) {
    const checkout = await this.insightsService.updateIncompleteCheckout(id, dto);
    return { checkout };
  }

  // ==================== SEARCH ANALYTICS ====================

  @Get("admin/insights/searches")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async getSearchAnalytics(
    @Query("mode") mode?: string,
    @Query("limit") limit?: string
  ) {
    return this.insightsService.getSearchAnalytics({
      mode,
      limit: limit ? Number(limit) : 60,
    });
  }

  @Delete("admin/insights/searches/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async deleteSearchLog(@Param("id") id: string) {
    return this.insightsService.deleteSearchLog(id);
  }

  private async resolveOptionalCustomerId(
    request: Request
  ): Promise<string | null> {
    const authHeader = request.headers.authorization;
    const token =
      (authHeader?.startsWith("Bearer ") ? authHeader.slice(7).trim() : null) ||
      (request.cookies?.[getAccessCookieName("customer")] as string | undefined) ||
      (request.cookies?.[LEGACY_ACCESS_COOKIE_NAME] as string | undefined) ||
      null;

    if (!token) return null;

    try {
      const secret = this.config.getOrThrow<string>("JWT_ACCESS_SECRET");
      const payload = await this.jwtService.verifyAsync<JwtPayload>(token, {
        secret,
      });
      return payload.role === Role.CUSTOMER ? payload.sub : null;
    } catch {
      return null;
    }
  }
}
