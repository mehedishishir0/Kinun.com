import {
  IsIn,
  IsNotEmpty,
  IsOptional,
  IsString,
  MaxLength,
} from "class-validator";
import { OrderStatus } from "@prisma/client";
import { IsEnum } from "class-validator";

export class PlaceOrderDto {
  @IsString()
  @IsNotEmpty()
  addressId!: string;

  @IsIn(["COD", "BKASH"])
  paymentMethod!: "COD" | "BKASH";

  @IsOptional()
  @IsString()
  @MaxLength(50)
  promoCode?: string;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  incompleteSessionKey?: string;
}

export class ExecuteOrderBkashDto {
  @IsString()
  @IsNotEmpty()
  paymentID!: string;

  @IsOptional()
  @IsString()
  status?: string;
}

export class UpdateOrderStatusDto {
  @IsEnum(OrderStatus)
  status!: OrderStatus;
}
