import {
  IsBoolean,
  IsInt,
  IsObject,
  IsOptional,
  IsString,
  Max,
  Min,
} from "class-validator";

export class AddCartItemDto {
  @IsOptional()
  @IsString()
  productId?: string;

  @IsOptional()
  @IsString()
  slug?: string;

  @IsOptional()
  @IsString()
  variantId?: string;

  @IsOptional()
  @IsObject()
  variants?: Record<string, string>;

  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(99)
  quantity?: number;
}

export class UpdateCartItemDto {
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(99)
  quantity?: number;

  @IsOptional()
  @IsBoolean()
  selected?: boolean;
}

export class SelectAllCartDto {
  @IsBoolean()
  selected!: boolean;

  @IsOptional()
  @IsString()
  storeName?: string;
}
