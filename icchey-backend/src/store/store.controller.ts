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
  Res,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { Role } from "@prisma/client";
import type { Response } from "express";
import type { JwtPayload } from "../auth/interfaces/auth.interface";
import { TokenService } from "../auth/token.service";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import {
  MAX_IMAGE_SIZE_BYTES,
  type UploadedImageFile,
} from "../upload/upload.service";
import { DeleteStoreDto } from "./dto/delete-store.dto";
import { UpdateSellerStatusDto } from "./dto/update-seller-status.dto";
import { UpdateStoreOfficialDto } from "./dto/update-store-official.dto";
import { UpdateStorePauseDto } from "./dto/update-store-pause.dto";
import { UpsertStoreDto } from "./dto/upsert-store.dto";
import { StoreService } from "./store.service";

@Controller()
export class StoreController {
  constructor(
    private readonly storeService: StoreService,
    private readonly tokenService: TokenService
  ) {}

  @Get("seller/store")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  async getMyStore(@CurrentUser() user: JwtPayload) {
    const store = await this.storeService.getMyStore(user.sub);
    return { store };
  }

  @Patch("seller/store")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  async upsertMyStore(
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpsertStoreDto
  ) {
    const store = await this.storeService.upsertMyStore(user.sub, dto);
    return { store };
  }

  @Post("seller/store/logo")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  @UseInterceptors(
    FileInterceptor("file", {
      limits: { fileSize: MAX_IMAGE_SIZE_BYTES },
    })
  )
  async uploadLogo(
    @CurrentUser() user: JwtPayload,
    @UploadedFile() file: UploadedImageFile | undefined
  ) {
    const store = await this.storeService.uploadLogo(user.sub, file);
    return { store };
  }

  @Delete("seller/store/logo")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  async removeLogo(@CurrentUser() user: JwtPayload) {
    const store = await this.storeService.removeLogo(user.sub);
    return { store };
  }

  @Post("seller/store/cover")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  @UseInterceptors(
    FileInterceptor("file", {
      limits: { fileSize: MAX_IMAGE_SIZE_BYTES },
    })
  )
  async uploadCover(
    @CurrentUser() user: JwtPayload,
    @UploadedFile() file: UploadedImageFile | undefined
  ) {
    const store = await this.storeService.uploadCover(user.sub, file);
    return { store };
  }

  @Delete("seller/store/cover")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  async removeCover(@CurrentUser() user: JwtPayload) {
    const store = await this.storeService.removeCover(user.sub);
    return { store };
  }

  @Patch("seller/store/pause")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  async updatePauseStatus(
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdateStorePauseDto
  ) {
    const store = await this.storeService.setPaused(user.sub, dto.isPaused);
    return { store };
  }

  @Delete("seller/store")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  @HttpCode(HttpStatus.OK)
  async deleteMyStore(
    @CurrentUser() user: JwtPayload,
    @Body() dto: DeleteStoreDto,
    @Res({ passthrough: true }) res: Response
  ) {
    const result = await this.storeService.deleteMyStoreAndAccount(
      user.sub,
      dto.confirmation
    );
    this.tokenService.clearAuthCookies(res, "seller");
    return result;
  }

  @Get("admin/sellers")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async listAdminSellers() {
    const sellers = await this.storeService.listAdminSellers();
    return { sellers };
  }

  @Patch("admin/sellers/:id/status")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async updateSellerStatus(
    @Param("id") id: string,
    @Body() dto: UpdateSellerStatusDto
  ) {
    const seller = await this.storeService.updateSellerStatus(id, dto);
    return { seller };
  }

  @Patch("admin/sellers/:id/official")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async updateSellerOfficial(
    @Param("id") id: string,
    @Body() dto: UpdateStoreOfficialDto
  ) {
    const seller = await this.storeService.updateSellerOfficial(id, dto);
    return { seller };
  }

  @Get("stores/showcase")
  async getPublicStoreShowcase() {
    return this.storeService.getPublicStoreShowcase();
  }

  @Get("stores/:slug")
  async getPublicStore(@Param("slug") slug: string) {
    const store = await this.storeService.getPublicStoreBySlug(slug);
    return { store };
  }
}
