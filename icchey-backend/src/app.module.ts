import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { APP_GUARD } from "@nestjs/core";
import { ThrottlerGuard, ThrottlerModule } from "@nestjs/throttler";
import { AppController } from "./app.controller";
import { AppService } from "./app.service";
import { AccountModule } from "./account/account.module";
import { AddressesModule } from "./addresses/addresses.module";
import { AdsModule } from "./ads/ads.module";
import { AuthModule } from "./auth/auth.module";
import { CartModule } from "./cart/cart.module";
import { CategoriesModule } from "./categories/categories.module";
import { ChatModule } from "./chat/chat.module";
import { CustomersModule } from "./customers/customers.module";
import { FlashDealsModule } from "./flash-deals/flash-deals.module";
import { InsightsModule } from "./insights/insights.module";
import { MailModule } from "./mail/mail.module";
import { NotificationsModule } from "./notifications/notifications.module";
import { OrdersModule } from "./orders/orders.module";
import { PrismaModule } from "./prisma/prisma.module";
import { ProductsModule } from "./products/products.module";
import { PromoCodesModule } from "./promo-codes/promo-codes.module";
import { ReviewsModule } from "./reviews/reviews.module";
import { SettingsModule } from "./settings/settings.module";
import { StoreModule } from "./store/store.module";
import { SupportModule } from "./support/support.module";
import { UploadModule } from "./upload/upload.module";
import { WishlistModule } from "./wishlist/wishlist.module";

@Module({
  imports: [
    ConfigModule.forRoot({
      isGlobal: true,
    }),
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 60,
      },
    ]),
    PrismaModule,
    SettingsModule,
    MailModule,
    NotificationsModule,
    AuthModule,
    UploadModule,
    StoreModule,
    CategoriesModule,
    ProductsModule,
    PromoCodesModule,
    ReviewsModule,
    CustomersModule,
    AccountModule,
    AddressesModule,
    AdsModule,
    FlashDealsModule,
    InsightsModule,
    CartModule,
    OrdersModule,
    WishlistModule,
    ChatModule,
    SupportModule,
  ],
  controllers: [AppController],
  providers: [
    AppService,
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule {}
