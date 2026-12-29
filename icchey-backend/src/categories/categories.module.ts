import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { UploadModule } from "../upload/upload.module";
import { CategoriesController } from "./categories.controller";
import { CategoriesService } from "./categories.service";

@Module({
  imports: [AuthModule, UploadModule],
  controllers: [CategoriesController],
  providers: [CategoriesService],
  exports: [CategoriesService],
})
export class CategoriesModule {}
