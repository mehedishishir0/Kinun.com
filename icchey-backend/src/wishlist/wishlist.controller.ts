import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Post,
  UseGuards,
} from "@nestjs/common";
import type { JwtPayload } from "../auth/interfaces/auth.interface";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { WishlistTargetDto } from "./dto/wishlist.dto";
import { WishlistService } from "./wishlist.service";

@Controller("wishlist")
@UseGuards(JwtAuthGuard)
export class WishlistController {
  constructor(private readonly wishlistService: WishlistService) {}

  @Get()
  async getWishlist(@CurrentUser() user: JwtPayload) {
    return this.wishlistService.getWishlist(user.sub);
  }

  @Post("items")
  async addItem(
    @CurrentUser() user: JwtPayload,
    @Body() dto: WishlistTargetDto
  ) {
    return this.wishlistService.addItem(user.sub, dto);
  }

  @Post("toggle")
  async toggleItem(
    @CurrentUser() user: JwtPayload,
    @Body() dto: WishlistTargetDto
  ) {
    return this.wishlistService.toggleItem(user.sub, dto);
  }

  @Delete("items/:idOrSlug")
  @HttpCode(HttpStatus.OK)
  async removeItem(
    @CurrentUser() user: JwtPayload,
    @Param("idOrSlug") idOrSlug: string
  ) {
    return this.wishlistService.removeItem(user.sub, idOrSlug);
  }

  @Delete()
  @HttpCode(HttpStatus.OK)
  async clearWishlist(@CurrentUser() user: JwtPayload) {
    return this.wishlistService.clearWishlist(user.sub);
  }
}
