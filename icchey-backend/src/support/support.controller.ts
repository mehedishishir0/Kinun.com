import {
  Body,
  Controller,
  Get,
  Param,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { Role } from "@prisma/client";
import type { JwtPayload } from "../auth/interfaces/auth.interface";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { JwtAuthGuard } from "../common/guards/jwt-auth.guard";
import { RolesGuard } from "../common/guards/roles.guard";
import {
  InitiateSellerSupportDto,
  SendSupportMessageDto,
} from "./dto/support.dto";
import { SupportService } from "./support.service";

@Controller()
export class SupportController {
  constructor(private readonly supportService: SupportService) {}

  // ==================== USER (SELLER & CUSTOMER) ====================

  @Get("support/session")
  @UseGuards(JwtAuthGuard)
  async getMySession(@CurrentUser() user: JwtPayload) {
    return this.supportService.getOrCreateUserSession(user.sub);
  }

  @Post("support/messages")
  @UseGuards(JwtAuthGuard)
  async sendMyMessage(
    @CurrentUser() user: JwtPayload,
    @Body() dto: SendSupportMessageDto
  ) {
    return this.supportService.sendUserMessage(user.sub, dto.body);
  }

  @Post("support/request-agent")
  @UseGuards(JwtAuthGuard)
  async requestAgent(@CurrentUser() user: JwtPayload) {
    return this.supportService.requestAgent(user.sub);
  }

  @Post("support/cancel-request")
  @UseGuards(JwtAuthGuard)
  async cancelRequest(@CurrentUser() user: JwtPayload) {
    return this.supportService.cancelRequest(user.sub);
  }

  @Post("support/end")
  @UseGuards(JwtAuthGuard)
  async endLiveChat(@CurrentUser() user: JwtPayload) {
    return this.supportService.endUserLiveChat(user.sub);
  }

  // ==================== ADMIN ====================

  @Get("admin/support/sessions")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPPORT)
  async listAdminSessions(@Query("type") type?: string) {
    const sessions = await this.supportService.listAdminSessions(type);
    return { sessions };
  }

  @Get("admin/support/sessions/:id/messages")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPPORT)
  async getAdminMessages(@Param("id") id: string) {
    const messages = await this.supportService.getAdminSessionMessages(id);
    return { messages };
  }

  @Post("admin/support/sessions/initiate-seller")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPPORT)
  async initiateSellerChat(
    @CurrentUser() user: JwtPayload,
    @Body() dto: InitiateSellerSupportDto
  ) {
    return this.supportService.initiateAdminSellerChat(user.sub, {
      subscriptionId: dto.subscriptionId,
      storeId: dto.storeId,
    });
  }

  @Post("admin/support/sessions/:id/approve")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPPORT)
  async approveSession(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string
  ) {
    return this.supportService.approveSession(user.sub, id);
  }

  @Post("admin/support/sessions/:id/reject")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPPORT)
  async rejectSession(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string
  ) {
    return this.supportService.resolveSession(user.sub, id, true);
  }

  @Post("admin/support/sessions/:id/end")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPPORT)
  async endAdminSession(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string
  ) {
    return this.supportService.resolveSession(user.sub, id, false);
  }

  @Post("admin/support/sessions/:id/messages")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.ADMIN, Role.SUPPORT)
  async sendAdminMessage(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() dto: SendSupportMessageDto
  ) {
    return this.supportService.sendAdminMessage(
      user.sub,
      id,
      dto.body,
      dto.subscriptionId
    );
  }
}
