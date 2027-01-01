import { Module } from "@nestjs/common";
import { AuthModule } from "../auth/auth.module";
import { WishlistModule } from "../wishlist/wishlist.module";
import { FlashDealsController } from "./flash-deals.controller";
import { FlashDealsService } from "./flash-deals.service";

@Module({
  imports: [AuthModule, WishlistModule],
  controllers: [FlashDealsController],
  providers: [FlashDealsService],
  exports: [FlashDealsService],
})
export class FlashDealsModule {}
