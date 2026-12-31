import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { UploadModule } from "../upload/upload.module";
import { ReviewsController } from "./reviews.controller";
import { ReviewsService } from "./reviews.service";

@Module({
  imports: [AuthModule, UploadModule],
  controllers: [ReviewsController],
  providers: [ReviewsService],
  exports: [ReviewsService],
})
export class ReviewsModule {}
