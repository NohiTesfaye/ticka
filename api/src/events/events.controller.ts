import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, Public, Roles } from '../common/decorators';
import { Role } from '../entities/entities';
import { CreateEventDto, ListEventsDto, UpdateEventDto } from './dto/event.dto';
import { EventsService } from './events.service';

@ApiTags('events')
@Controller('events')
export class EventsController {
  constructor(private events: EventsService) {}

  @Public() @Get()
  list(@Query() q: ListEventsDto) { return this.events.list(q); }

  @Roles(Role.ORGANIZER) @Get('mine')
  mine(@CurrentUser() u: AuthUser) { return this.events.mine(u); }

  @Public() @Get(':id')
  one(@Param('id', ParseUUIDPipe) id: string) { return this.events.findPublic(id); }

  @Roles(Role.ORGANIZER) @Post()
  create(@CurrentUser() u: AuthUser, @Body() dto: CreateEventDto) { return this.events.create(u, dto); }

  @Roles(Role.ORGANIZER) @Patch(':id')
  update(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: UpdateEventDto) {
    return this.events.update(u, id, dto);
  }

  @Roles(Role.ORGANIZER) @Delete(':id')
  cancel(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.events.cancel(u, id); }

  @Roles(Role.ORGANIZER) @Get(':id/attendance')
  attendance(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.events.attendance(u, id); }
}
