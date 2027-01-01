import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";

export class SendCartReminderDto {
  @IsString()
  @IsNotEmpty()
  userId!: string;

  @IsOptional()
  @IsIn(["BOTH", "EMAIL", "IN_APP"])
  channel?: "BOTH" | "EMAIL" | "IN_APP";

  @IsString()
  @MinLength(10)
  @MaxLength(800)
  message!: string;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  promoCode?: string;
}
