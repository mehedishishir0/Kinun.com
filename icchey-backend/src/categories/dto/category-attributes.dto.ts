import {
  ArrayMaxSize,
  IsArray,
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from "class-validator";

export const SPEC_ATTRIBUTE_TYPES = [
  "select",
  "text",
  "number",
  "date",
] as const;

export type SpecAttributeType = (typeof SPEC_ATTRIBUTE_TYPES)[number];

export class VariantAttributeDto {
  @IsString()
  @IsNotEmpty({ message: "Variant field key is required." })
  @MaxLength(60)
  key!: string;

  @IsString()
  @IsNotEmpty({ message: "Variant field label is required." })
  @MaxLength(60)
  label!: string;

  @IsArray()
  @ArrayMaxSize(40)
  @IsString({ each: true })
  presets!: string[];

  @IsBoolean()
  allowCustom!: boolean;
}

export class SpecAttributeDto {
  @IsString()
  @IsNotEmpty({ message: "Specification field key is required." })
  @MaxLength(60)
  key!: string;

  @IsString()
  @IsNotEmpty({ message: "Specification field label is required." })
  @MaxLength(60)
  label!: string;

  @IsIn(SPEC_ATTRIBUTE_TYPES, {
    message: "Spec type must be select, text, number, or date.",
  })
  type!: SpecAttributeType;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  placeholder?: string;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(60)
  @IsString({ each: true })
  options?: string[];
}
