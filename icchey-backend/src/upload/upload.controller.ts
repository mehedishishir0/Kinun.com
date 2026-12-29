import {
  BadRequestException,
  Controller,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import {
  ALLOWED_UPLOAD_FOLDERS,
  MAX_IMAGE_SIZE_BYTES,
  type UploadFolder,
  type UploadedImageFile,
  UploadService,
} from "./upload.service";

@Controller("upload")
@UseGuards(JwtAuthGuard)
export class UploadController {
  constructor(private readonly uploadService: UploadService) {}

  @Post("image")
  @UseInterceptors(
    FileInterceptor("file", {
      limits: { fileSize: MAX_IMAGE_SIZE_BYTES },
    })
  )
  async uploadImage(
    @UploadedFile() file: UploadedImageFile | undefined,
    @Query("folder") folderParam?: string
  ) {
    const folder = this.resolveFolder(folderParam);
    return this.uploadService.uploadImage(file, folder);
  }

  private resolveFolder(folderParam?: string): UploadFolder {
    if (!folderParam) return "stores";
    const normalized = folderParam.trim().toLowerCase();
    if ((ALLOWED_UPLOAD_FOLDERS as readonly string[]).includes(normalized)) {
      return normalized as UploadFolder;
    }
    throw new BadRequestException(
      `Invalid upload folder. Allowed folders: ${ALLOWED_UPLOAD_FOLDERS.join(", ")}.`
    );
  }
}
