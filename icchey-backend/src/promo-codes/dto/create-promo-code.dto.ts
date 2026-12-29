import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsDateString,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from "class-validator";

export class CreatePromoCodeDto {
  @IsString()
  @IsNotEmpty({ message: "Promo code is required." })
  @MaxLength(40, { message: "Promo code must be 40 characters or less." })
  code!: string;

  @IsIn(["PERCENT", "FIXED", "FREESHIP"], {
    message: "Discount type must be PERCENT, FIXED, or FREESHIP.",
  })
  discountType!: "PERCENT" | "FIXED" | "FREESHIP";

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  value?: number;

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
  @Type(() => Number)
  @IsInt()
  @Min(1, { message: "Usage limit must be at least 1." })
  usageLimit?: number;

  @IsIn(["ALL_PRODUCTS", "SPECIFIC_PRODUCTS"], {
    message: "applyScope must be ALL_PRODUCTS or SPECIFIC_PRODUCTS.",
  })
  applyScope!: "ALL_PRODUCTS" | "SPECIFIC_PRODUCTS";

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(100)
  @IsString({ each: true })
  productIds?: string[];

  @IsOptional()
  @IsDateString({}, { message: "Please provide a valid expiry date." })
  expiresAt?: string | null;
}
