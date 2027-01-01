import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { Role } from "@prisma/client";
import type { JwtPayload } from "../auth/interfaces/auth.interface";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import { CreateProductDto } from "./dto/create-product.dto";
import { UpdateProductDto } from "./dto/update-product.dto";
import { ProductsService } from "./products.service";

@Controller()
export class ProductsController {
  constructor(private readonly productsService: ProductsService) {}

  @Get("seller/products")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  async listMyProducts(@CurrentUser() user: JwtPayload) {
    const products = await this.productsService.listSellerProducts(user.sub);
    return { products };
  }

  @Get("seller/products/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  async getMyProduct(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string
  ) {
    const product = await this.productsService.getSellerProduct(user.sub, id);
    return { product };
  }

  @Post("seller/products")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  async createProduct(
    @CurrentUser() user: JwtPayload,
    @Body() dto: CreateProductDto
  ) {
    const product = await this.productsService.createProduct(user.sub, dto);
    return { product };
  }

  @Patch("seller/products/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  async updateProduct(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() dto: UpdateProductDto
  ) {
    const product = await this.productsService.updateSellerProduct(
      user.sub,
      id,
      dto
    );
    return { product };
  }

  @Post("seller/products/:id/duplicate")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  async duplicateProduct(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string
  ) {
    const product = await this.productsService.duplicateSellerProduct(
      user.sub,
      id
    );
    return { product };
  }

  @Delete("seller/products/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  @HttpCode(HttpStatus.OK)
  async deleteProduct(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string
  ) {
    return this.productsService.deleteSellerProduct(user.sub, id);
  }

  @Get("admin/products")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async listAdminProducts(
    @Query("q") q?: string,
    @Query("category") category?: string,
    @Query("status") status?: string
  ) {
    const products = await this.productsService.listAdminProducts({
      q,
      category,
      status,
    });
    return { products };
  }

  @Get("admin/products/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async getAdminProduct(@Param("id") id: string) {
    const product = await this.productsService.getAdminProduct(id);
    return { product };
  }

  @Patch("admin/products/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async updateAdminProduct(
    @Param("id") id: string,
    @Body() dto: UpdateProductDto
  ) {
    const product = await this.productsService.updateAdminProduct(id, dto);
    return { product };
  }

  @Get("products")
  async listPublic(
    @Query("q") q?: string,
    @Query("category") category?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string,
    @Query("sort") sort?: string
  ) {
    return this.productsService.listPublicProducts({
      q,
      category,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
      sort,
    });
  }

  @Get("products/feed")
  @Header("Cache-Control", "no-store")
  async getPublicFeed(
    @Query("tab") tab?: string,
    @Query("category") category?: string,
    @Query("store") store?: string,
    @Query("q") q?: string,
    @Query("minPrice") minPrice?: string,
    @Query("maxPrice") maxPrice?: string,
    @Query("minRating") minRating?: string,
    @Query("sort") sort?: string,
    @Query("page") page?: string,
    @Query("limit") limit?: string
  ) {
    return this.productsService.getPublicProductFeed({
      tab,
      category,
      store,
      q,
      minPrice: minPrice !== undefined && minPrice !== "" ? Number(minPrice) : undefined,
      maxPrice: maxPrice !== undefined && maxPrice !== "" ? Number(maxPrice) : undefined,
      minRating: minRating !== undefined && minRating !== "" ? Number(minRating) : undefined,
      sort,
      page: page ? Number(page) : undefined,
      limit: limit ? Number(limit) : undefined,
    });
  }

  @Get("products/search/suggestions")
  @Header("Cache-Control", "no-store")
  async getSearchSuggestions(
    @Query("q") q?: string,
    @Query("limit") limit?: string
  ) {
    return this.productsService.getSearchSuggestions(
      q ?? "",
      limit ? Number(limit) : 6
    );
  }

  @Get("products/:slug")
  async getPublicBySlug(@Param("slug") slug: string) {
    const product = await this.productsService.getPublicProductBySlug(slug);
    return { product };
  }
}
