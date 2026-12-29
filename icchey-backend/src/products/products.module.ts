import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { UploadModule } from "../upload/upload.module";
import { ProductsController } from "./products.controller";
import { ProductsService } from "./products.service";

@Module({
  imports: [AuthModule, UploadModule],
  controllers: [ProductsController],
  providers: [ProductsService],
  exports: [ProductsService],
})
export class ProductsModule {}
