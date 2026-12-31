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
import { ChatService } from "./chat.service";
import { OpenConversationDto, SendChatMessageDto } from "./dto/chat.dto";

@Controller()
export class ChatController {
  constructor(private readonly chatService: ChatService) {}

  // ==================== CUSTOMER ====================

  @Get("chat/conversations")
  @UseGuards(JwtAuthGuard)
  async listCustomerConversations(@CurrentUser() user: JwtPayload) {
    const conversations = await this.chatService.listCustomerConversations(
      user.sub
    );
    return { conversations };
  }

  @Post("chat/conversations")
  @UseGuards(JwtAuthGuard)
  async openCustomerConversation(
    @CurrentUser() user: JwtPayload,
    @Body() dto: OpenConversationDto
  ) {
    return this.chatService.openCustomerConversation(user.sub, dto);
  }

  @Get("chat/conversations/:id/messages")
  @UseGuards(JwtAuthGuard)
  async getCustomerMessages(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Query("after") after?: string
  ) {
    const messages = await this.chatService.getCustomerMessages(
      user.sub,
      id,
      after
    );
    return { messages };
  }

  @Post("chat/conversations/:id/messages")
  @UseGuards(JwtAuthGuard)
  async sendCustomerMessage(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() dto: SendChatMessageDto
  ) {
    const message = await this.chatService.sendCustomerMessage(
      user.sub,
      id,
      dto
    );
    return { message };
  }

  // ==================== SELLER ====================

  @Get("seller/chat/conversations")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  async listSellerConversations(@CurrentUser() user: JwtPayload) {
    const conversations = await this.chatService.listSellerConversations(
      user.sub
    );
    return { conversations };
  }

  @Get("seller/chat/conversations/:id/messages")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  async getSellerMessages(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Query("after") after?: string
  ) {
    const messages = await this.chatService.getSellerMessages(
      user.sub,
      id,
      after
    );
    return { messages };
  }

  @Post("seller/chat/conversations/:id/messages")
  @UseGuards(JwtAuthGuard, RolesGuard)
  @Roles(Role.SELLER)
  async sendSellerMessage(
    @CurrentUser() user: JwtPayload,
    @Param("id") id: string,
    @Body() dto: SendChatMessageDto
  ) {
    const message = await this.chatService.sendSellerMessage(user.sub, id, dto);
    return { message };
  }
}
