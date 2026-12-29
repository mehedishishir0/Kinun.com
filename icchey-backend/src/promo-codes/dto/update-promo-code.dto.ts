import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Min,
} from "class-validator";

export class UpdatePromoCodeDto {
  @IsOptional()
  @IsIn(["ACTIVE", "PAUSED"])
  status?: "ACTIVE" | "PAUSED";

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  usageLimit?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  minOrder?: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  maxDiscount?: number | null;

  @IsOptional()
  @IsIn(["ALL_PRODUCTS", "SPECIFIC_PRODUCTS"])
  applyScope?: "ALL_PRODUCTS" | "SPECIFIC_PRODUCTS";

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  productIds?: string[];

  @IsOptional()
  @IsDateString()
  expiresAt?: string | null;
}
