import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
  ValidateNested,
} from "class-validator";
import {
  ProductImageInputDto,
  ProductVariantInputDto,
} from "./create-product.dto";

export class UpdateProductVariantInputDto extends ProductVariantInputDto {
  @IsOptional()
  @IsString()
  id?: string;
}

export class UpdateProductDto {
  @IsOptional()
  @IsString()
  @MinLength(2, { message: "Product title must be at least 2 characters." })
  @MaxLength(160, { message: "Product title must be 160 characters or less." })
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  brand?: string;

  @IsOptional()
  @IsString()
  categoryId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20000, {
    message: "Product description is too long (max 20,000 characters).",
  })
  description?: string;

  @IsOptional()
  @IsObject()
  specs?: Record<string, string>;

  @IsOptional()
  @IsBoolean()
  hasVariants?: boolean;

  @IsOptional()
  @IsObject()
  variantOptions?: Record<string, string[]>;

  @IsOptional()
  @IsIn(["ACTIVE", "DRAFT"])
  status?: "ACTIVE" | "DRAFT";

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(6, { message: "You can upload up to 6 product images." })
  @ValidateNested({ each: true })
  @Type(() => ProductImageInputDto)
  images?: ProductImageInputDto[];

  @IsOptional()
  @IsArray()
  @ArrayMinSize(1, { message: "At least one variant/price entry is required." })
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => UpdateProductVariantInputDto)
  variants?: UpdateProductVariantInputDto[];
}
