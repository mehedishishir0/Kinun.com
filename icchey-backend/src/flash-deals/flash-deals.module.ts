import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { FlashDealsController } from "./flash-deals.controller";
import { FlashDealsService } from "./flash-deals.service";

@Module({
  imports: [AuthModule],
  controllers: [FlashDealsController],
  providers: [FlashDealsService],
  exports: [FlashDealsService],
})
export class FlashDealsModule {}
