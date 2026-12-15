import { Body, Controller, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, Roles } from '../common/decorators';
import { Role } from '../entities/entities';
import { CreateTicketTypeDto } from './ticket-types.dto';
import { TicketTypesService } from './ticket-types.service';

@ApiTags('ticket-types')
@Controller('events')
export class TicketTypesController {
  constructor(private svc: TicketTypesService) {}

  @Roles(Role.ORGANIZER) @Post(':id/ticket-types')
  add(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: CreateTicketTypeDto) {
    return this.svc.add(u, id, dto);
  }
}
