import { Type } from "class-transformer";
import {
  IsIn,
  IsInt,
  IsNotEmpty,
  IsNumber,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from "class-validator";

export class SubmitFlashDealItemDto {
  @IsString()
  @IsNotEmpty({ message: "Product is required." })
  productId!: string;

  @Type(() => Number)
  @IsNumber()
  @Min(1, { message: "Flash deal price must be greater than 0." })
  flashPrice!: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  flashStock?: number | null;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;
}

export class UpdateFlashDealItemDto {
  @IsOptional()
  @IsIn(["PENDING", "APPROVED", "REJECTED"])
  status?: "PENDING" | "APPROVED" | "REJECTED";

  @IsOptional()
  @Type(() => Number)
  @IsNumber()
  @Min(1)
  flashPrice?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(0)
  sortOrder?: number;

  @IsOptional()
  @IsString()
  @MaxLength(300)
  rejectionReason?: string;
}
