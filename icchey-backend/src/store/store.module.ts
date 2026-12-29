import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { UploadModule } from "../upload/upload.module";
import { StoreController } from "./store.controller";
import { StoreService } from "./store.service";

@Module({
  imports: [AuthModule, UploadModule],
  controllers: [StoreController],
  providers: [StoreService],
  exports: [StoreService],
})
export class StoreModule {}
