import { Body, Controller, Get, Patch, UseGuards } from "@nestjs/common";
import { Role } from "@prisma/client";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { UpdatePlatformSettingsDto } from "./dto/update-platform-settings.dto";
import { SettingsService } from "./settings.service";

@Controller()
export class SettingsController {
  constructor(private readonly settingsService: SettingsService) {}

  @Get("settings/checkout")
  async getPublicCheckoutSettings() {
    const settings = await this.settingsService.getPlatformSettings();
    return {
      requireCodDeliveryAdvance: settings.requireCodDeliveryAdvance,
    };
  }

  @Get("admin/settings")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async getAdminSettings() {
    const settings = await this.settingsService.getPlatformSettings();
    return { settings };
  }

  @Patch("admin/settings")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async updateAdminSettings(@Body() dto: UpdatePlatformSettingsDto) {
    const settings = await this.settingsService.updatePlatformSettings(dto);
    return { settings };
  }
}
