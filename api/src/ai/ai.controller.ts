import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Throttle } from '@nestjs/throttler';
import { Roles } from '../common/decorators';
import { Role } from '../entities/entities';
import { GenerateDescriptionDto } from './ai.dto';
import { AiService } from './ai.service';

@ApiTags('ai')
@Controller('ai')
export class AiController {
  constructor(private ai: AiService) {}

  // Organizers only + 5/min: every call costs real money
  @Roles(Role.ORGANIZER)
  @Throttle({ default: { limit: 5, ttl: 60_000 } })
  @Post('event-description') @HttpCode(200)
  async eventDescription(@Body() dto: GenerateDescriptionDto) {
    return { description: await this.ai.eventDescription(dto) };
  }
}
