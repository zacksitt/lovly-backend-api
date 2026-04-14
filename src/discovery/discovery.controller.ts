import {
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import { JwtAuthGuard } from '../auth/jwt-auth.guard';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { DiscoveryService } from './discovery.service';

@Controller('profiles')
@UseGuards(JwtAuthGuard)
export class DiscoveryController {
  constructor(private readonly discoveryService: DiscoveryService) {}

  @Get('discover')
  discover(
    @CurrentUser() user: { userId: string },
    @Query('limit', new ParseIntPipe({ optional: true })) limit?: number,
  ) {
    return this.discoveryService.discover(user.userId, limit);
  }

  @Post(':id/like')
  like(
    @CurrentUser() user: { userId: string },
    @Param('id') targetUserId: string,
  ) {
    return this.discoveryService.react(user.userId, targetUserId, 'like');
  }

  @Post(':id/skip')
  skip(
    @CurrentUser() user: { userId: string },
    @Param('id') targetUserId: string,
  ) {
    return this.discoveryService.react(user.userId, targetUserId, 'skip');
  }
}
