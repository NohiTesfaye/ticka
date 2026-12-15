import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Patch, Post, Query, UploadedFile, UseInterceptors } from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiBody, ApiConsumes, ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, Public, Roles } from '../common/decorators';
import { Role } from '../entities/entities';
import { imageUploadOptions } from '../uploads/uploads.constants';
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

  // Guards run BEFORE the file interceptor, so anonymous users can't even push bytes at this route
  @Roles(Role.ORGANIZER) @Post(':id/image')
  @ApiConsumes('multipart/form-data')
  @ApiBody({ schema: { type: 'object', properties: { file: { type: 'string', format: 'binary' } } } })
  @UseInterceptors(FileInterceptor('file', imageUploadOptions))
  uploadImage(
    @CurrentUser() u: AuthUser,
    @Param('id', ParseUUIDPipe) id: string,
    @UploadedFile() file: Express.Multer.File,
  ) {
    return this.events.setImage(u, id, file);
  }

  @Roles(Role.ORGANIZER) @Delete(':id')
  cancel(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.events.cancel(u, id); }

  @Roles(Role.ORGANIZER) @Get(':id/attendance')
  attendance(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) { return this.events.attendance(u, id); }
}
