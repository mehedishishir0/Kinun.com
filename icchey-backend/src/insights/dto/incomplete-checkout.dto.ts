import {
  IsArray,
  IsEnum,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from "class-validator";
import { IncompleteCheckoutStatus } from "@prisma/client";

export class UpsertIncompleteCheckoutDto {
  @IsString()
  @MinLength(8)
  @MaxLength(80)
  sessionKey!: string;

  @IsOptional()
  @IsString()
  @MaxLength(120)
  customerName?: string;

  @IsOptional()
  @IsString()
  @MaxLength(30)
  phone?: string;

  @IsOptional()
  @IsString()
  @MaxLength(160)
  email?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  district?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  upazila?: string;

  @IsOptional()
  @IsString()
  @MaxLength(260)
  street?: string;

  @IsOptional()
  @IsString()
  @MaxLength(20)
  paymentMethod?: string;

  @IsOptional()
  @IsString()
  @MaxLength(50)
  promoCode?: string;

  @IsOptional()
  @IsNumber()
  @Min(0)
  subtotal?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  deliveryFee?: number;

  @IsOptional()
  @IsNumber()
  @Min(0)
  totalAmount?: number;

  @IsOptional()
  @IsArray()
  items?: Array<{
    productId?: string;
    slug?: string;
    title: string;
    image?: string;
    qty: number;
    unitPrice: number;
  }>;
}

export class UpdateIncompleteCheckoutDto {
  @IsOptional()
  @IsEnum(IncompleteCheckoutStatus)
  status?: IncompleteCheckoutStatus;

  @IsOptional()
  @IsString()
  @MaxLength(500)
  adminNote?: string;
}
