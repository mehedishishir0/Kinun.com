import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
  MinLength,
} from "class-validator";

export type FollowUpChannel = "BOTH" | "EMAIL" | "IN_APP";

export class SendFollowUpDto {
  @IsString()
  @IsNotEmpty()
  userId!: string;

  @IsString()
  @IsNotEmpty()
  productId!: string;

  @IsString()
  @MinLength(10)
  @MaxLength(800)
  message!: string;

  @IsOptional()
  @IsIn(["BOTH", "EMAIL", "IN_APP"])
  channel?: FollowUpChannel;

  @IsOptional()
  @IsString()
  @MaxLength(40)
  promoCode?: string;
}
