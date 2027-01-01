import {
  Controller,
  Get,
  Header,
  Param,
  Patch,
  Query,
  UseGuards,
} from "@nestjs/common";
import type { JwtPayload } from "../auth/interfaces/auth.interface";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { NotificationsService } from "./notifications.service";

@Controller("notifications")
@UseGuards(JwtAuthGuard)
export class NotificationsController {
  constructor(private readonly notificationsService: NotificationsService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  async list(
    @CurrentUser() user: JwtPayload,
    @Query("unread") unread?: string,
    @Query("limit") limit?: string
  ) {
    return this.notificationsService.listForUser(user.sub, {
      unreadOnly: unread === "true" || unread === "1",
      limit: limit ? Number(limit) : 30,
    });
  }

  @Get("unread-count")
  @Header("Cache-Control", "no-store")
  async unreadCount(@CurrentUser() user: JwtPayload) {
    return this.notificationsService.getUnreadCount(user.sub);
  }

  @Patch("read-all")
  async markAllRead(@CurrentUser() user: JwtPayload) {
    return this.notificationsService.markAllRead(user.sub);
  }

  @Patch(":id/read")
  async markRead(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string
  ) {
    return this.notificationsService.markRead(user.sub, id);
  }
}
