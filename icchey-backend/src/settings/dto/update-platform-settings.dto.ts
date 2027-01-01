import { IsBoolean } from "class-validator";

export class UpdatePlatformSettingsDto {
  @IsBoolean()
  requireCodDeliveryAdvance!: boolean;
}
