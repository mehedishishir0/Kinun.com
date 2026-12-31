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
import { Role } from "@prisma/client";
import type { JwtPayload } from "../auth/interfaces/auth.interface";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import {
  CreateReviewDto,
  SellerReplyReviewDto,
  UpdateReviewDto,
} from "./dto/review.dto";
import { ReviewsService } from "./reviews.service";

@Controller()
export class ReviewsController {
  constructor(private readonly reviewsService: ReviewsService) {}

  @Get("account/reviews")
  @UseGuards(JwtAuthGuard)
  getMyReviews(@CurrentUser() user: JwtPayload) {
    return this.reviewsService.listCustomerReviewsAndPending(user.sub);
  }

  @Post("account/reviews")
  @UseGuards(JwtAuthGuard)
  createReview(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateReviewDto
  ) {
    return this.reviewsService.createReview(user.sub, dto);
  }

  @Patch("account/reviews/:id")
  @UseGuards(JwtAuthGuard)
  updateReview(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() dto: UpdateReviewDto
  ) {
    return this.reviewsService.updateReview(user.sub, id, dto);
  }

  @Delete("account/reviews/:id")
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  deleteReview(@CurrentUser() user: JwtPayload, @Param("id") id: string) {
    return this.reviewsService.deleteReview(user.sub, id);
  }

  @Get("products/:slug/reviews")
  getProductReviews(@Param("slug") slug: string) {
    return this.reviewsService.getProductReviews(slug);
  }

  @Post("reviews/:id/helpful")
  @HttpCode(HttpStatus.OK)
  markHelpful(@Param("id") id: string) {
    return this.reviewsService.markHelpful(id);
  }

  // ==================== SELLER ====================

  @Get("seller/reviews")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  listSellerReviews(@CurrentUser() user: JwtPayload) {
    return this.reviewsService.listSellerReviews(user.sub);
  }

  @Post("seller/reviews/:id/reply")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  @HttpCode(HttpStatus.OK)
  replyToReview(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() dto: SellerReplyReviewDto
  ) {
    return this.reviewsService.replyToReview(user.sub, id, dto.reply);
  }

  // ==================== ADMIN ====================

  @Get("admin/reviews")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  listAdminReviews() {
    return this.reviewsService.listAdminReviews();
  }

  @Delete("admin/reviews/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  deleteAdminReview(@Param("id") id: string) {
    return this.reviewsService.deleteAdminReview(id);
  }
}
