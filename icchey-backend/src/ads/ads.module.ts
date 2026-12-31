import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { UploadModule } from "../upload/upload.module";
import { AdsController } from "./ads.controller";
import { AdsService } from "./ads.service";
import { BkashService } from "./bkash.service";

@Module({
  imports: [AuthModule, UploadModule],
  controllers: [AdsController],
  providers: [AdsService, BkashService],
  exports: [AdsService, BkashService],
})
export class AdsModule {}
