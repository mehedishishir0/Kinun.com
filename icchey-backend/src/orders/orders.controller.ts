import {
  Body,
  Controller,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  Patch,
  Post,
  UseGuards,
} from "@nestjs/common";
import { Role } from "@prisma/client";
import type { JwtPayload } from "../auth/interfaces/auth.interface";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import {
  ExecuteOrderBkashDto,
  PlaceOrderDto,
  UpdateOrderStatusDto,
} from "./dto/order.dto";
import { OrdersService } from "./orders.service";

@Controller()
export class OrdersController {
  constructor(private readonly ordersService: OrdersService) {}

  // ==================== CUSTOMER CHECKOUT & ORDERS ====================

  @Post("orders/place")
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  placeOrder(@CurrentUser() user: JwtPayload, @Body() dto: PlaceOrderDto) {
    return this.ordersService.placeOrder(user.sub, dto);
  }

  @Post("orders/bkash/execute")
  @UseGuards(JwtAuthGuard)
  @HttpCode(HttpStatus.OK)
  executeOrderBkash(
    @CurrentUser() user: JwtPayload,
    @Body() dto: ExecuteOrderBkashDto
  ) {
    return this.ordersService.executeOrderBkash(
      user.sub,
      dto.paymentID,
      dto.status
    );
  }

  @Get("orders/receipt/:groupCode")
  @UseGuards(JwtAuthGuard)
  getOrderReceipt(
    @CurrentUser() user: JwtPayload,
    @Param("groupCode") groupCode: string
  ) {
    return this.ordersService.getOrderReceipt(user.sub, groupCode);
  }

  @Get("account/orders")
  @UseGuards(JwtAuthGuard)
  async listCustomerOrders(@CurrentUser() user: JwtPayload) {
    const orders = await this.ordersService.listCustomerOrders(user.sub);
    return { orders };
  }

  // ==================== SELLER ORDERS ====================

  @Get("seller/orders")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  async listSellerOrders(@CurrentUser() user: JwtPayload) {
    const orders = await this.ordersService.listSellerOrders(user.sub);
    return { orders };
  }

  @Patch("seller/orders/:id/status")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  async updateSellerOrderStatus(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() dto: UpdateOrderStatusDto
  ) {
    const order = await this.ordersService.updateSellerOrderStatus(
      user.sub,
      id,
      dto.status
    );
    return { order };
  }

  // ==================== ADMIN ORDERS ====================

  @Get("admin/orders")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async listAdminOrders() {
    const orders = await this.ordersService.listAdminOrders();
    return { orders };
  }

  @Patch("admin/orders/:id/status")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN)
  async updateAdminOrderStatus(
    @Param("id") id: string,
    @Body() dto: UpdateOrderStatusDto
  ) {
    const order = await this.ordersService.updateAdminOrderStatus(
      id,
      dto.status
    );
    return { order };
  }
}
