import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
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
