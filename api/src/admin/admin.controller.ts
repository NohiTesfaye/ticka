import { Body, Controller, Get, Param, ParseEnumPipe, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { Roles } from '../common/decorators';
import { EventStatus, OrganizerStatus, Role } from '../entities/entities';
import { ActiveDto, EventStatusDto, OrganizerStatusDto } from './admin.dto';
import { AdminService } from './admin.service';

@ApiTags('admin')
@Roles(Role.ADMIN) // class-level: every route in here is admin-only
@Controller('admin')
export class AdminController {
  constructor(private admin: AdminService) {}

  @Get('stats') stats() { return this.admin.stats(); }
  @Get('users') users() { return this.admin.listUsers(); }

  @Get('organizers')
  organizers(@Query('status', new ParseEnumPipe(OrganizerStatus, { optional: true })) status?: OrganizerStatus) {
    return this.admin.organizers(status);
  }

  @Get('events')
  events(@Query('status', new ParseEnumPipe(EventStatus, { optional: true })) status?: EventStatus) {
    return this.admin.listEvents(status);
  }

  @Patch('events/:id/status')
  eventStatus(@Param('id', ParseUUIDPipe) id: string, @Body() dto: EventStatusDto) {
    return this.admin.setEventStatus(id, dto.status);
  }

  @Patch('organizers/:id')
  organizer(@Param('id', ParseUUIDPipe) id: string, @Body() dto: OrganizerStatusDto) {
    return this.admin.setOrganizerStatus(id, dto.status);
  }

  @Patch('users/:id/active')
  active(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ActiveDto) {
    return this.admin.setActive(id, dto.isActive);
  }
}
