import {
  IsIn,
  IsObject,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";

export class UpdateProductDto {
  @IsOptional()
  @IsString()
  @MinLength(2, { message: "Product title must be at least 2 characters." })
  @MaxLength(160)
  title?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  brand?: string;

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
  @IsIn(["ACTIVE", "DRAFT"])
  status?: "ACTIVE" | "DRAFT";
}
