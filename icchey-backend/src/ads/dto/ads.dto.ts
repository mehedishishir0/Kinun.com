import {
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsEnum,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from "class-validator";
import { BannerStatus, SubscriptionTierTone } from "@prisma/client";

export class CreateHeroBannerDto {
  @IsString()
  @IsNotEmpty()
  imageUrl!: string;

  @IsOptional()
  @IsString()
  publicId?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  targetUrl!: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  altText?: string;
}

export class UpdateHeroBannerStatusDto {
  @IsEnum(BannerStatus)
  status!: BannerStatus;
}

export class ReorderHeroBannersDto {
  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  ids!: string[];
}

export class UpsertSubscriptionPlanDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(40)
  tierLabel!: string;

  @IsEnum(SubscriptionTierTone)
  tierTone!: SubscriptionTierTone;

  @IsInt()
  @Min(1)
  @Max(50)
  dailyAds!: number;

  @IsNumber()
  @Min(1)
  @Max(100000)
  dailyRate!: number;

  @IsArray()
  @ArrayMinSize(1)
  @IsString({ each: true })
  features!: string[];

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class TogglePlanActiveDto {
  @IsBoolean()
  isActive!: boolean;
}

export class CreateBkashCheckoutDto {
  @IsString()
  @IsNotEmpty()
  planId!: string;

  @IsInt()
  @Min(1)
  @Max(365)
  days!: number;
}

export class CompleteBkashCheckoutDto {
  @IsString()
  @IsNotEmpty()
  paymentID!: string;

  @IsOptional()
  @IsString()
  status?: string;
}

export class CreateSellerHeroAdDto {
  @IsString()
  @IsNotEmpty()
  imageUrl!: string;

  @IsOptional()
  @IsString()
  publicId?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  targetUrl!: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  preferredStartDate?: string;
}

export class ResubmitSellerHeroAdDto {
  @IsString()
  @IsNotEmpty()
  imageUrl!: string;

  @IsOptional()
  @IsString()
  publicId?: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  targetUrl!: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  preferredStartDate?: string;
}

export class RejectHeroAdDto {
  @IsOptional()
  @IsString()
  @MaxLength(255)
  reason?: string;
}
