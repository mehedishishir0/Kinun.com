import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";

export class ProductImageInputDto {
  @IsString()
  @IsNotEmpty()
  url!: string;

  @IsOptional()
  @IsString()
  publicId?: string | null;
}

export class ProductVariantInputDto {
  @IsOptional()
  @IsObject()
  attrs?: Record<string, string>;

  @Type(() => Number)
  @IsNumber()
  @Min(0.01, { message: "Variant price must be greater than 0." })
  price!: number;

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(0)
  salePrice?: number | null;

  @Type(() => Number)
  @IsInt()
  @Min(0, { message: "Stock cannot be negative." })
  stock!: number;

  @IsString()
  @IsNotEmpty({ message: "SKU is required." })
  @MaxLength(80)
  sku!: string;
}

export class CreateProductDto {
  @IsString()
  @MinLength(2, { message: "Product title must be at least 2 characters." })
  @MaxLength(160, { message: "Product title must be 160 characters or less." })
  title!: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  brand?: string;

  @IsString()
  @IsNotEmpty({ message: "Category is required." })
  categoryId!: string;

  @IsOptional()
  @IsString()
  @MaxLength(20000, {
    message: "Product description is too long (max 20,000 characters).",
  })
  description?: string;

  @IsOptional()
  @IsObject()
  specs?: Record<string, string>;

  @IsBoolean()
  hasVariants!: boolean;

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

  @IsArray()
  @ArrayMinSize(1, { message: "At least one variant/price entry is required." })
  @ArrayMaxSize(100)
  @ValidateNested({ each: true })
  @Type(() => ProductVariantInputDto)
  variants!: ProductVariantInputDto[];
}
