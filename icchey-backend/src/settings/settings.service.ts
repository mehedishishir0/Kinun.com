import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import type { UpdatePlatformSettingsDto } from "./dto/update-platform-settings.dto";

export interface PlatformSettingsState {
  requireCodDeliveryAdvance: boolean;
  updatedAt: Date;
}

const DEFAULT_SETTINGS_ID = "default";

@Injectable()
export class SettingsService {
  constructor(private readonly prisma: PrismaService) {}

  async getPlatformSettings(): Promise<PlatformSettingsState> {
    const existing = await this.prisma.platformSetting.findUnique({
      where: { id: DEFAULT_SETTINGS_ID },
    });
    if (existing) {
      return {
        requireCodDeliveryAdvance: existing.requireCodDeliveryAdvance,
        updatedAt: existing.updatedAt,
      };
    }

    const created = await this.prisma.platformSetting.upsert({
      where: { id: DEFAULT_SETTINGS_ID },
      create: {
        id: DEFAULT_SETTINGS_ID,
        requireCodDeliveryAdvance: false,
      },
      update: {},
    });

    return {
      requireCodDeliveryAdvance: created.requireCodDeliveryAdvance,
      updatedAt: created.updatedAt,
    };
  }

  async updatePlatformSettings(
    dto: UpdatePlatformSettingsDto
  ): Promise<PlatformSettingsState> {
    const updated = await this.prisma.platformSetting.upsert({
      where: { id: DEFAULT_SETTINGS_ID },
      create: {
        id: DEFAULT_SETTINGS_ID,
        requireCodDeliveryAdvance: dto.requireCodDeliveryAdvance,
      },
      update: {
        requireCodDeliveryAdvance: dto.requireCodDeliveryAdvance,
      },
    });

    return {
      requireCodDeliveryAdvance: updated.requireCodDeliveryAdvance,
      updatedAt: updated.updatedAt,
    };
  }
}
