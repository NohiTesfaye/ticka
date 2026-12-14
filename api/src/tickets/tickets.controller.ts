import { Controller, Get } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, Roles } from '../common/decorators';
import { Role } from '../entities/entities';
import { TicketsService } from './tickets.service';

@ApiTags('tickets')
@Controller('tickets')
export class TicketsController {
  constructor(private tickets: TicketsService) {}

  @Roles(Role.ATTENDEE, Role.ORGANIZER) @Get('mine')
  mine(@CurrentUser() u: AuthUser) { return this.tickets.mine(u.id); }
}
