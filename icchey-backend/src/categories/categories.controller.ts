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
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { Role } from "@prisma/client";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import {
  MAX_IMAGE_SIZE_BYTES,
  type UploadedImageFile,
} from "../upload/upload.service";
import { CategoriesService } from "./categories.service";
import { CreateCategoryDto } from "./dto/create-category.dto";
import { UpdateCategoryDto } from "./dto/update-category.dto";

@Controller()
export class CategoriesController {
  constructor(private readonly categoriesService: CategoriesService) {}

  @Get("categories")
  @Header("Cache-Control", "no-store")
  async listPublic() {
    const categories = await this.categoriesService.listPublicCategories();
    return { categories };
  }

  @Get("categories/:id/attributes")
  async getAttributes(@Param("id") idOrSlug: string) {
    return this.categoriesService.getCategoryAttributes(idOrSlug);
  }

  @Get("admin/categories")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async listAdmin() {
    const categories = await this.categoriesService.listAdminCategories();
    return { categories };
  }

  @Post("admin/categories")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async create(@Body() dto: CreateCategoryDto) {
    const category = await this.categoriesService.createCategory(dto);
    return { category };
  }

  @Patch("admin/categories/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async update(@Param("id") id: string, @Body() dto: UpdateCategoryDto) {
    const category = await this.categoriesService.updateCategory(id, dto);
    return { category };
  }

  @Post("admin/categories/:id/image")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @UseInterceptors(
    FileInterceptor("file", {
      limits: { fileSize: MAX_IMAGE_SIZE_BYTES },
    })
  )
  async uploadImage(
    @Param("id") id: string,
    @UploadedFile() file: UploadedImageFile | undefined
  ) {
    const category = await this.categoriesService.uploadImage(id, file);
    return { category };
  }

  @Delete("admin/categories/:id/image")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async removeImage(@Param("id") id: string) {
    const category = await this.categoriesService.removeImage(id);
    return { category };
  }

  @Delete("admin/categories/:id")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  @HttpCode(HttpStatus.OK)
  async delete(@Param("id") id: string) {
    return this.categoriesService.deleteCategory(id);
  }
}
