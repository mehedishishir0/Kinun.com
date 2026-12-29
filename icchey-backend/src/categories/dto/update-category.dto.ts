import { Type } from "class-transformer";
import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from "class-validator";
import {
  SpecAttributeDto,
  VariantAttributeDto,
} from "./category-attributes.dto";

export class UpdateCategoryDto {
  @IsOptional()
  @IsString()
  @MinLength(2, { message: "Category name must be at least 2 characters." })
  @MaxLength(80, { message: "Category name must be 80 characters or less." })
  name?: string;

  @IsOptional()
  @IsString()
  parentId?: string | null;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  colorKey?: string | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(12)
  @ValidateNested({ each: true })
  @Type(() => VariantAttributeDto)
  variantAttributes?: VariantAttributeDto[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(24)
  @ValidateNested({ each: true })
  @Type(() => SpecAttributeDto)
  specAttributes?: SpecAttributeDto[];
}
