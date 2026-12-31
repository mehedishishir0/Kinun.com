import { IsOptional, IsString, MaxLength, MinLength } from "class-validator";

export class SendSupportMessageDto {
  @IsString()
  @MinLength(1)
  @MaxLength(2000)
  body!: string;

  @IsOptional()
  @IsString()
  subscriptionId?: string;
}

export class InitiateSellerSupportDto {
  @IsOptional()
  @IsString()
  subscriptionId?: string;

  @IsOptional()
  @IsString()
  storeId?: string;
}
