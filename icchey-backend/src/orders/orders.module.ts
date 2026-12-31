import { Module } from "@nestjs/common";
import { AddressesModule } from "../addresses/addresses.module";
import { AdsModule } from "../ads/ads.module";
import { AuthModule } from "../auth/auth.module";
import { OrdersController } from "./orders.controller";
import { OrdersService } from "./orders.service";

@Module({
  imports: [AuthModule, AddressesModule, AdsModule],
  controllers: [OrdersController],
  providers: [OrdersService],
  exports: [OrdersService],
})
export class OrdersModule {}
