import {
  IsEmail,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";

export class UpsertStoreDto {
  @IsString()
  @MinLength(2, { message: "Store name must be at least 2 characters." })
  @MaxLength(80, { message: "Store name must be 80 characters or less." })
  name!: string;

  @IsOptional()
  @IsString()
  @MaxLength(200, { message: "Tagline must be 200 characters or less." })
  tagline?: string;

  @IsOptional()
  @IsString()
  @MaxLength(200, { message: "Address must be 200 characters or less." })
  address?: string;

  @IsOptional()
  @IsString()
  @MaxLength(100, { message: "City must be 100 characters or less." })
  city?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30, { message: "Phone must be 30 characters or less." })
  phone?: string;

  @IsOptional()
  @IsEmail({}, { message: "Please enter a valid store email address." })
  @MaxLength(120)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(120, { message: "Business hours must be 120 characters or less." })
  businessHours?: string;
}
