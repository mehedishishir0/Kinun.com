import {
  Body,
  Controller,
  Delete,
  Get,
  Patch,
  Post,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import type { JwtPayload } from "../auth/interfaces/auth.interface";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import type { UploadedImageFile } from "../upload/upload.service";
import { AccountService } from "./account.service";
import { UpdatePreferencesDto } from "./dto/update-preferences.dto";
import { UpdateProfileDto } from "./dto/update-profile.dto";

const MAX_AVATAR_BYTES = 2 * 1024 * 1024; // 2 MB

@Controller("account")
@UseGuards(JwtAuthGuard)
export class AccountController {
  constructor(private readonly accountService: AccountService) {}

  @Get("profile")
  async getProfile(@CurrentUser() user: JwtPayload) {
    const profile = await this.accountService.getProfile(user.sub);
    return { user: profile };
  }

  @Patch("profile")
  async updateProfile(
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdateProfileDto
  ) {
    const profile = await this.accountService.updateProfile(user.sub, dto);
    return { user: profile };
  }

  @Patch("preferences")
  async updatePreferences(
    @CurrentUser() user: JwtPayload,
    @Body() dto: UpdatePreferencesDto
  ) {
    const profile = await this.accountService.updatePreferences(user.sub, dto);
    return { user: profile };
  }

  @Post("avatar")
  @UseInterceptors(
    FileInterceptor("file", {
      limits: { fileSize: MAX_AVATAR_BYTES },
    })
  )
  async uploadAvatar(
    @CurrentUser() user: JwtPayload,
    @UploadedFile() file: UploadedImageFile | undefined
  ) {
    const profile = await this.accountService.uploadAvatar(user.sub, file);
    return { user: profile };
  }

  @Delete("avatar")
  async removeAvatar(@CurrentUser() user: JwtPayload) {
    const profile = await this.accountService.removeAvatar(user.sub);
    return { user: profile };
  }
}
