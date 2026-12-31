import {
  IsBoolean,
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from "class-validator";

export class CreateAddressDto {
  @IsOptional()
  @IsIn(["Home", "Office", "Other"])
  label?: "Home" | "Office" | "Other";

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  recipient!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(25)
  phone!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  district!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  upazila!: string;

  @IsString()
  @IsNotEmpty()
  @MaxLength(250)
  street!: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

export class UpdateAddressDto {
  @IsOptional()
  @IsIn(["Home", "Office", "Other"])
  label?: "Home" | "Office" | "Other";

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  recipient?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(25)
  phone?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(80)
  district?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  upazila?: string;

  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(250)
  street?: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

export class CheckoutPreviewDto {
  @IsOptional()
  @IsString()
  addressId?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  promoCode?: string;

  @IsOptional()
  @IsIn(["dhaka", "outside"])
  fallbackZone?: "dhaka" | "outside";
}
