import { IsOptional, IsString } from "class-validator";

export class WishlistTargetDto {
  @IsOptional()
  @IsString()
  productId?: string;

  @IsOptional()
  @IsString()
  slug?: string;
}
