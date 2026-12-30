import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import type { JwtPayload } from "../auth/interfaces/auth.interface";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { CartService } from "./cart.service";
import {
  AddCartItemDto,
  SelectAllCartDto,
  UpdateCartItemDto,
} from "./dto/cart.dto";

@Controller("cart")
@UseGuards(JwtAuthGuard)
export class CartController {
  constructor(private readonly cartService: CartService) {}

  @Get()
  async getCart(@CurrentUser() user: JwtPayload) {
    return this.cartService.getCart(user.sub);
  }

  @Post("items")
  async addItem(
    @CurrentUser() user: JwtPayload,
    @Body() dto: AddCartItemDto
  ) {
    return this.cartService.addItem(user.sub, dto);
  }

  @Patch("select-all")
  async selectAll(
    @CurrentUser() user: JwtPayload,
    @Body() dto: SelectAllCartDto
  ) {
    return this.cartService.selectAll(user.sub, dto);
  }

  @Patch("items/:id")
  async updateItem(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() dto: UpdateCartItemDto
  ) {
    return this.cartService.updateItem(user.sub, id, dto);
  }

  @Delete("selected")
  @HttpCode(HttpStatus.OK)
  async removeSelected(@CurrentUser() user: JwtPayload) {
    return this.cartService.removeSelected(user.sub);
  }

  @Delete("items/:id")
  @HttpCode(HttpStatus.OK)
  async removeItem(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string
  ) {
    return this.cartService.removeItem(user.sub, id);
  }

  @Delete()
  @HttpCode(HttpStatus.OK)
  async clearCart(@CurrentUser() user: JwtPayload) {
    return this.cartService.clearCart(user.sub);
  }
}
