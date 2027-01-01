import {
  BadRequestException,
  Injectable,
  InternalServerErrorException,
  Logger,
  ServiceUnavailableException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { v2 as cloudinary, type UploadApiResponse } from "cloudinary";

export interface UploadedImageFile {
  buffer: Buffer;
  mimetype: string;
  size: number;
  originalname: string;
}

export interface UploadedImageResult {
  url: string;
  publicId: string;
  width: number;
  height: number;
  format: string;
}

export const ALLOWED_UPLOAD_FOLDERS = [
  "stores",
  "products",
  "categories",
  "banners",
  "hero-ads",
  "avatars",
  "reviews",
] as const;

export type UploadFolder = (typeof ALLOWED_UPLOAD_FOLDERS)[number];

export const MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB

const ALLOWED_MIME_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);

function hasValidImageMagicBytes(buffer: Buffer, mimetype: string): boolean {
  if (buffer.length < 12) return false;
  if (mimetype === "image/jpeg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimetype === "image/png") {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimetype === "image/gif") {
    return (
      buffer[0] === 0x47 &&
      buffer[1] === 0x49 &&
      buffer[2] === 0x46 &&
      buffer[3] === 0x38
    );
  }
  if (mimetype === "image/webp") {
    return (
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  if (mimetype === "image/avif") {
    const boxType = buffer.subarray(4, 8).toString("ascii");
    const majorBrand = buffer.subarray(8, 12).toString("ascii");
    return (
      boxType === "ftyp" &&
      (majorBrand === "avif" ||
        majorBrand === "avis" ||
        majorBrand === "mif1" ||
        majorBrand === "msf1")
    );
  }
  return false;
}

@Injectable()
export class UploadService {
  private readonly logger = new Logger(UploadService.name);
  private readonly isConfigured: boolean;

  constructor(private readonly config: ConfigService) {
    const cloudName = this.config.get<string>("CLOUDINARY_CLOUD_NAME")?.trim();
    const apiKey = this.config.get<string>("CLOUDINARY_API_KEY")?.trim();
    const apiSecret = this.config.get<string>("CLOUDINARY_API_SECRET")?.trim();

    if (cloudName && apiKey && apiSecret) {
      cloudinary.config({
        cloud_name: cloudName,
        api_key: apiKey,
        api_secret: apiSecret,
        secure: true,
      });
      this.isConfigured = true;
    } else {
      this.isConfigured = false;
      this.logger.warn(
        "Cloudinary is not configured (CLOUDINARY_CLOUD_NAME/CLOUDINARY_API_KEY/CLOUDINARY_API_SECRET missing). Image uploads will return 503 until configured."
      );
    }
  }

  validateImageFile(file: UploadedImageFile | undefined): UploadedImageFile {
    if (!file) {
      throw new BadRequestException("Please select an image file to upload.");
    }

    if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
      throw new BadRequestException(
        "Only JPEG, PNG, WebP, AVIF, and GIF images are allowed."
      );
    }

    if (file.size > MAX_IMAGE_SIZE_BYTES) {
      throw new BadRequestException("Image size must be 5 MB or less.");
    }

    if (!hasValidImageMagicBytes(file.buffer, file.mimetype)) {
      throw new BadRequestException("The uploaded file is not a valid image.");
    }

    return file;
  }

  async uploadImage(
    file: UploadedImageFile | undefined,
    folder: UploadFolder = "stores"
  ): Promise<UploadedImageResult> {
    if (!this.isConfigured) {
      throw new ServiceUnavailableException(
        "Image upload service is not configured. Please set Cloudinary credentials in the server environment."
      );
    }

    const validFile = this.validateImageFile(file);

    const result = await new Promise<UploadApiResponse>((resolve, reject) => {
      const stream = cloudinary.uploader.upload_stream(
        {
          folder: `icchey/${folder}`,
          resource_type: "image",
          transformation: [{ quality: "auto", fetch_format: "auto" }],
        },
        (error, uploadResult) => {
          if (error || !uploadResult) {
            reject(
              error ??
                new InternalServerErrorException(
                  "Failed to upload image to Cloudinary."
                )
            );
            return;
          }
          resolve(uploadResult);
        }
      );

      stream.end(validFile.buffer);
    }).catch((error: unknown) => {
      this.logger.error(
        "Cloudinary upload failed",
        error instanceof Error ? error.message : String(error)
      );
      throw new InternalServerErrorException(
        "Could not upload image. Please try again."
      );
    });

    return {
      url: result.secure_url,
      publicId: result.public_id,
      width: result.width,
      height: result.height,
      format: result.format,
    };
  }

  async deleteImage(publicId: string | null | undefined): Promise<void> {
    if (!publicId || !this.isConfigured) return;

    try {
      await cloudinary.uploader.destroy(publicId, { resource_type: "image" });
    } catch (error) {
      this.logger.warn(
        `Failed to delete Cloudinary asset ${publicId}: ${
          error instanceof Error ? error.message : String(error)
        }`
      );
    }
  }
}
