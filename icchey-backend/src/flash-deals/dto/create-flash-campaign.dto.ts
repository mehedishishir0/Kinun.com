import { Type } from "class-transformer";
import {
  IsBoolean,
  IsDateString,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  Max,
  MaxLength,
  Min,
} from "class-validator";

export class CreateFlashCampaignDto {
  @IsString()
  @IsNotEmpty({ message: "Campaign title is required." })
  @MaxLength(80)
  title!: string;

  @IsDateString({}, { message: "Please provide a valid start date/time." })
  startAt!: string;

  @IsDateString({}, { message: "Please provide a valid end date/time." })
  endAt!: string;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(90)
  minDiscountPercent?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  minStock?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  @Max(100)
  maxSlots?: number;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}
