import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { Role } from "@prisma/client";
import type { JwtPayload } from "../auth/interfaces/auth.interface";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { CreateFlashCampaignDto } from "./dto/create-flash-campaign.dto";
import {
  SubmitFlashDealItemDto,
  UpdateFlashDealItemDto,
} from "./dto/flash-deal-item.dto";
import { UpdateFlashCampaignDto } from "./dto/update-flash-campaign.dto";
import { FlashDealsService } from "./flash-deals.service";

@Controller()
export class FlashDealsController {
  constructor(private readonly flashDealsService: FlashDealsService) {}

  // ==================== PUBLIC ====================

  @Get("flash-deals/active")
  @Header("Cache-Control", "public, max-age=15, stale-while-revalidate=30")
  async getActive() {
    return this.flashDealsService.getActiveFlashDeals();
  }

  // ==================== ADMIN ====================

  @Get("admin/flash-deals/campaigns")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async listAdminCampaigns() {
    const campaigns = await this.flashDealsService.listAdminCampaigns();
    return { campaigns };
  }

  @Post("admin/flash-deals/campaigns")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async createCampaign(@Body() dto: CreateFlashCampaignDto) {
    const campaign = await this.flashDealsService.createCampaign(dto);
    return { campaign };
  }

  @Patch("admin/flash-deals/campaigns/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async updateCampaign(
    @Param("id") id: string,
    @Body() dto: UpdateFlashCampaignDto
  ) {
    const campaign = await this.flashDealsService.updateCampaign(id, dto);
    return { campaign };
  }

  @Delete("admin/flash-deals/campaigns/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  async deleteCampaign(@Param("id") id: string) {
    return this.flashDealsService.deleteCampaign(id);
  }

  @Get("admin/flash-deals/campaigns/:id/items")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async listCampaignItems(@Param("id") id: string) {
    const items = await this.flashDealsService.listCampaignItems(id);
    return { items };
  }

  @Post("admin/flash-deals/campaigns/:id/items")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async addAdminItem(
    @Param("id") id: string,
    @Body() dto: SubmitFlashDealItemDto
  ) {
    const item = await this.flashDealsService.addAdminCampaignItem(id, dto);
    return { item };
  }

  @Patch("admin/flash-deals/items/:itemId")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async updateAdminItem(
    @Param("itemId") itemId: string,
    @Body() dto: UpdateFlashDealItemDto
  ) {
    const item = await this.flashDealsService.updateAdminCampaignItem(
      itemId,
      dto
    );
    return { item };
  }

  @Delete("admin/flash-deals/items/:itemId")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  async deleteAdminItem(@Param("itemId") itemId: string) {
    return this.flashDealsService.deleteAdminCampaignItem(itemId);
  }

  // ==================== SELLER ====================

  @Get("seller/flash-deals/campaigns")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  async listSellerCampaigns(@CurrentUser() user: JwtPayload) {
    const campaigns = await this.flashDealsService.listSellerCampaigns(
      user.sub
    );
    return { campaigns };
  }

  @Post("seller/flash-deals/campaigns/:id/apply")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  async applyProduct(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() dto: SubmitFlashDealItemDto
  ) {
    const item = await this.flashDealsService.applySellerProduct(
      user.sub,
      id,
      dto
    );
    return { item };
  }

  @Delete("seller/flash-deals/items/:itemId")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  @HttpCode(HttpStatus.OK)
  async withdrawSubmission(
    @CurrentUser() user: JwtPayload,
    @Param("itemId") itemId: string
  ) {
    return this.flashDealsService.withdrawSellerSubmission(user.sub, itemId);
  }
}
