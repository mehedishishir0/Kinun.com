import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Patch,
  Post,
  Put,
  UseGuards,
} from "@nestjs/common";
import { Role } from "@prisma/client";
import type { JwtPayload } from "../auth/interfaces/auth.interface";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { AdsService } from "./ads.service";
import {
  CompleteBkashCheckoutDto,
  CreateBkashCheckoutDto,
  CreateHeroBannerDto,
  CreateSellerHeroAdDto,
  RejectHeroAdDto,
  ReorderHeroBannersDto,
  ResubmitSellerHeroAdDto,
  TogglePlanActiveDto,
  UpdateHeroBannerStatusDto,
  UpsertSubscriptionPlanDto,
} from "./dto/ads.dto";

@Controller()
export class AdsController {
  constructor(private readonly adsService: AdsService) {}

  // ==================== PUBLIC WEBSITE ====================

  @Get("banners/public")
  getPublicHeroSlides() {
    return this.adsService.getPublicHeroSlides();
  }

  @Post("banners/public/:id/click")
  trackClick(@Param("id") id: string) {
    return this.adsService.trackHeroAdClick(id);
  }

  @Get("subscription-plans")
  getPublicPlans() {
    return this.adsService.listPlans(true);
  }

  // ==================== SELLER ====================

  @Get("seller/subscription")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  getSellerSubscription(@CurrentUser() user: JwtPayload) {
    return this.adsService.getSellerSubscriptionSummary(user.sub);
  }

  @Post("seller/subscription/bkash/create")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  createBkashCheckout(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateBkashCheckoutDto
  ) {
    return this.adsService.initiateBkashCheckout(user.sub, dto.planId, dto.days);
  }

  @Post("seller/subscription/bkash/execute")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  completeBkashCheckout(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CompleteBkashCheckoutDto
  ) {
    return this.adsService.completeBkashCheckout(
      user.sub,
      dto.paymentID,
      dto.status
    );
  }

  @Get("seller/hero-ads")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  listSellerHeroAds(@CurrentUser() user: JwtPayload) {
    return this.adsService.listSellerHeroAds(user.sub);
  }

  @Post("seller/hero-ads")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  createSellerHeroAd(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateSellerHeroAdDto
  ) {
    return this.adsService.createSellerHeroAd(user.sub, dto);
  }

  @Patch("seller/hero-ads/:id/resubmit")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  resubmitSellerHeroAd(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() dto: ResubmitSellerHeroAdDto
  ) {
    return this.adsService.resubmitSellerHeroAd(user.sub, id, dto);
  }

  @Patch("seller/hero-ads/:id/toggle")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  toggleSellerHeroAd(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string
  ) {
    return this.adsService.toggleSellerHeroAdPause(user.sub, id);
  }

  @Delete("seller/hero-ads/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  deleteSellerHeroAd(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string
  ) {
    return this.adsService.deleteSellerHeroAd(user.sub, id);
  }

  // ==================== ADMIN BANNERS (/banners) ====================

  @Get("admin/banners")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  listAdminBanners() {
    return this.adsService.listAdminBanners();
  }

  @Post("admin/banners")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  createAdminBanner(@Body() dto: CreateHeroBannerDto) {
    return this.adsService.createAdminBanner(dto);
  }

  @Patch("admin/banners/reorder")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  reorderAdminBanners(@Body() dto: ReorderHeroBannersDto) {
    return this.adsService.reorderAdminBanners(dto.ids);
  }

  @Patch("admin/banners/:id/status")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  updateAdminBannerStatus(
    @Param("id") id: string,
    @Body() dto: UpdateHeroBannerStatusDto
  ) {
    return this.adsService.updateAdminBannerStatus(id, dto.status);
  }

  @Delete("admin/banners/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  deleteAdminBanner(@Param("id") id: string) {
    return this.adsService.deleteAdminBanner(id);
  }

  // ==================== ADMIN SUBSCRIPTION PLANS (/subscriptions) ====================

  @Get("admin/subscription-plans")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  listAdminPlans() {
    return this.adsService.listPlans(false);
  }

  @Post("admin/subscription-plans")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  createPlan(@Body() dto: UpsertSubscriptionPlanDto) {
    return this.adsService.createPlan(dto);
  }

  @Put("admin/subscription-plans/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  updatePlan(@Param("id") id: string, @Body() dto: UpsertSubscriptionPlanDto) {
    return this.adsService.updatePlan(id, dto);
  }

  @Patch("admin/subscription-plans/:id/active")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  togglePlanActive(
    @Param("id") id: string,
    @Body() dto: TogglePlanActiveDto
  ) {
    return this.adsService.togglePlanActive(id, dto.isActive);
  }

  @Delete("admin/subscription-plans/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  deletePlan(@Param("id") id: string) {
    return this.adsService.deletePlan(id);
  }

  // ==================== ADMIN SUBSCRIBERS (/subscribers) ====================

  @Get("admin/subscribers")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  listAdminSubscribers() {
    return this.adsService.listAdminSubscribers();
  }

  @Post("admin/subscribers/:id/refund")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  refundSubscription(
    @Param("id") id: string,
    @Body() dto: RejectHeroAdDto
  ) {
    return this.adsService.refundSubscription(id, dto.reason);
  }

  // ==================== ADMIN HERO ADS (/hero-ads) ====================

  @Get("admin/hero-ads")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  listAdminHeroAds() {
    return this.adsService.listAdminHeroAds();
  }

  @Post("admin/hero-ads/:id/approve")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  approveAdminHeroAd(@Param("id") id: string) {
    return this.adsService.approveAdminHeroAd(id);
  }

  @Post("admin/hero-ads/:id/pause")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  pauseAdminHeroAd(@Param("id") id: string) {
    return this.adsService.pauseAdminHeroAd(id);
  }

  @Post("admin/hero-ads/:id/reject")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  rejectAdminHeroAd(
    @Param("id") id: string,
    @Body() dto: RejectHeroAdDto
  ) {
    return this.adsService.rejectAdminHeroAd(id, dto.reason);
  }

  @Delete("admin/hero-ads/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  deleteAdminHeroAd(@Param("id") id: string) {
    return this.adsService.deleteAdminHeroAd(id);
  }
}
