import { IsBoolean, IsOptional } from "class-validator";

export class UpdatePreferencesDto {
  @IsOptional()
  @IsBoolean()
  orderAlerts?: boolean;

  @IsOptional()
  @IsBoolean()
  smsAlerts?: boolean;

  @IsOptional()
  @IsBoolean()
  promoEmails?: boolean;
}
