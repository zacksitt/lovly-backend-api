import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { SendMessageDto } from './dto/send-message.dto';
import { ChatGateway } from './chat.gateway';
import { ChatService } from './chat.service';

@Controller('chats')
@UseGuards(JwtAuthGuard)
export class ChatController {
  constructor(
    private readonly chatService: ChatService,
    private readonly chatGateway: ChatGateway,
  ) {}

  @Get()
  listChats(@CurrentUser() user: { userId: string }) {
    return this.chatService.listChats(user.userId);
  }

  @Delete('match/:matchId')
  unmatch(
    @CurrentUser() user: { userId: string },
    @Param('matchId') matchId: string,
  ) {
    return this.chatService.unmatchByMatchId(user.userId, matchId);
  }

  @Get(':conversationId/peer')
  peerProfile(
    @CurrentUser() user: { userId: string },
    @Param('conversationId') conversationId: string,
  ) {
    return this.chatService.getPeerProfileByConversation(
      user.userId,
      conversationId,
    );
  }

  @Get(':conversationId/messages')
  listMessages(
    @CurrentUser() user: { userId: string },
    @Param('conversationId') conversationId: string,
  ) {
    return this.chatService.listMessages(user.userId, conversationId);
  }

  @Post(':conversationId/messages')
  async sendMessage(
    @CurrentUser() user: { userId: string },
    @Param('conversationId') conversationId: string,
    @Body() dto: SendMessageDto,
  ) {
    const message = await this.chatService.sendMessage(
      user.userId,
      conversationId,
      dto,
    );
    const wire = this.chatService.toWireMessage(message);
    this.chatGateway.emitMessageNew(wire);
    return message;
  }
}
