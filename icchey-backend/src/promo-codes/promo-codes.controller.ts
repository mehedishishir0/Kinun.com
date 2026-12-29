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
  UseGuards,
} from "@nestjs/common";
import { Role } from "@prisma/client";
import type { JwtPayload } from "../auth/interfaces/auth.interface";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { CreatePromoCodeDto } from "./dto/create-promo-code.dto";
import { UpdatePromoCodeDto } from "./dto/update-promo-code.dto";
import { ValidatePromoCodeDto } from "./dto/validate-promo-code.dto";
import { PromoCodesService } from "./promo-codes.service";

@Controller()
export class PromoCodesController {
  constructor(private readonly promoCodesService: PromoCodesService) {}

  // ==================== SELLER ====================

  @Get("seller/promo-codes")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  async listSellerPromos(@CurrentUser() user: JwtPayload) {
    const promoCodes = await this.promoCodesService.listSellerPromos(user.sub);
    return { promoCodes };
  }

  @Post("seller/promo-codes")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  async createSellerPromo(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreatePromoCodeDto
  ) {
    const promoCode = await this.promoCodesService.createSellerPromo(
      user.sub,
      dto
    );
    return { promoCode };
  }

  @Patch("seller/promo-codes/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  async updateSellerPromo(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() dto: UpdatePromoCodeDto
  ) {
    const promoCode = await this.promoCodesService.updateSellerPromo(
      user.sub,
      id,
      dto
    );
    return { promoCode };
  }

  @Delete("seller/promo-codes/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  @HttpCode(HttpStatus.OK)
  async deleteSellerPromo(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string
  ) {
    return this.promoCodesService.deleteSellerPromo(user.sub, id);
  }

  // ==================== ADMIN ====================

  @Get("admin/promo-codes")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async listAdminPromos(@Query("includeSeller") includeSeller?: string) {
    const promoCodes = await this.promoCodesService.listAdminPromos(
      includeSeller === "true"
    );
    return { promoCodes };
  }

  @Post("admin/promo-codes")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async createAdminPromo(@Body() dto: CreatePromoCodeDto) {
    const promoCode = await this.promoCodesService.createAdminPromo(dto);
    return { promoCode };
  }

  @Patch("admin/promo-codes/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async updateAdminPromo(
    @Param("id") id: string,
    @Body() dto: UpdatePromoCodeDto
  ) {
    const promoCode = await this.promoCodesService.updateAdminPromo(id, dto);
    return { promoCode };
  }

  @Delete("admin/promo-codes/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  async deleteAdminPromo(@Param("id") id: string) {
    return this.promoCodesService.deleteAdminPromo(id);
  }

  // ==================== CHECKOUT ====================

  @Post("promo-codes/validate")
  @HttpCode(HttpStatus.OK)
  async validatePromoCode(@Body() dto: ValidatePromoCodeDto) {
    return this.promoCodesService.validatePromoCode(dto);
  }
}
