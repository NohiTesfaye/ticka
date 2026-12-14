import { BadRequestException, Body, Controller, Get, Injectable, Module, NotFoundException, Param, ParseUUIDPipe, Patch, Query } from '@nestjs/common';
import { ApiProperty, ApiTags } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { IsBoolean, IsIn } from 'class-validator';
import { Repository } from 'typeorm';
import { Roles } from '../common/decorators';
import {
  Event, EventStatus, Order, OrderStatus, OrganizerStatus, Role, Ticket, TicketStatus, User,
} from '../entities/entities';
import { UsersService } from '../users/users.service';

class EventStatusDto {
  @ApiProperty({ enum: [EventStatus.PUBLISHED, EventStatus.DRAFT, EventStatus.CANCELLED] })
  @IsIn([EventStatus.PUBLISHED, EventStatus.DRAFT, EventStatus.CANCELLED]) status: EventStatus;
}
class OrganizerStatusDto {
  @ApiProperty({ enum: [OrganizerStatus.APPROVED, OrganizerStatus.REJECTED] })
  @IsIn([OrganizerStatus.APPROVED, OrganizerStatus.REJECTED]) status: OrganizerStatus;
}
class ActiveDto { @ApiProperty() @IsBoolean() isActive: boolean; }

@Injectable()
export class AdminService {
  constructor(
    @InjectRepository(User) private users: Repository<User>,
    @InjectRepository(Event) private events: Repository<Event>,
    @InjectRepository(Order) private orders: Repository<Order>,
    @InjectRepository(Ticket) private tickets: Repository<Ticket>,
  ) {}

  async stats() {
    const rev = await this.orders
      .createQueryBuilder('o')
      .select('COALESCE(SUM(o.totalEtb), 0)', 'sum')
      .where('o.status = :s', { s: OrderStatus.PAID })
      .getRawOne();
    return {
      users: {
        total: await this.users.count(),
        attendees: await this.users.count({ where: { role: Role.ATTENDEE } }),
        organizers: await this.users.count({ where: { role: Role.ORGANIZER } }),
        pendingOrganizers: await this.users.count({ where: { organizerStatus: OrganizerStatus.PENDING } }),
      },
      events: {
        total: await this.events.count(),
        published: await this.events.count({ where: { status: EventStatus.PUBLISHED } }),
        pending: await this.events.count({ where: { status: EventStatus.PENDING } }),
      },
      orders: { paid: await this.orders.count({ where: { status: OrderStatus.PAID } }) },
      tickets: {
        issued: await this.tickets.count(),
        checkedIn: await this.tickets.count({ where: { status: TicketStatus.USED } }),
      },
      revenueEtb: Number(rev.sum),
    };
  }

  listUsers() {
    return this.users.find({ order: { createdAt: 'DESC' }, take: 200 }).then((rows) => rows.map(UsersService.sanitize));
  }
  organizers(status?: OrganizerStatus) {
    return this.users
      .find({ where: { role: Role.ORGANIZER, ...(status ? { organizerStatus: status } : {}) }, order: { createdAt: 'DESC' } })
      .then((rows) => rows.map(UsersService.sanitize));
  }
  listEvents(status?: EventStatus) {
    return this.events.find({ where: status ? { status } : {}, relations: { organizer: true, ticketTypes: true }, order: { createdAt: 'DESC' } })
      .then((rows) => rows.map((e) => ({ ...e, organizer: e.organizer && { id: e.organizer.id, name: e.organizer.name, email: e.organizer.email } })));
  }

  async setEventStatus(id: string, status: EventStatus) {
    const ev = await this.events.findOneBy({ id });
    if (!ev) throw new NotFoundException('Event not found');
    ev.status = status;
    return this.events.save(ev);
  }
  async setOrganizerStatus(id: string, status: OrganizerStatus) {
    const u = await this.users.findOneBy({ id, role: Role.ORGANIZER });
    if (!u) throw new NotFoundException('Organizer not found');
    u.organizerStatus = status;
    return UsersService.sanitize(await this.users.save(u));
  }
  async setActive(id: string, isActive: boolean) {
    const u = await this.users.findOneBy({ id });
    if (!u) throw new NotFoundException('User not found');
    if (u.role === Role.ADMIN) throw new BadRequestException('Cannot deactivate an admin');
    u.isActive = isActive;
    return UsersService.sanitize(await this.users.save(u));
  }
}

@ApiTags('admin')
@Roles(Role.ADMIN)
@Controller('admin')
export class AdminController {
  constructor(private admin: AdminService) {}

  @Get('stats') stats() { return this.admin.stats(); }
  @Get('users') users() { return this.admin.listUsers(); }
  @Get('organizers') organizers(@Query('status') status?: OrganizerStatus) { return this.admin.organizers(status); }
  @Get('events') events(@Query('status') status?: EventStatus) { return this.admin.listEvents(status); }

  @Patch('events/:id/status')
  eventStatus(@Param('id', ParseUUIDPipe) id: string, @Body() dto: EventStatusDto) { return this.admin.setEventStatus(id, dto.status); }
  @Patch('organizers/:id')
  organizer(@Param('id', ParseUUIDPipe) id: string, @Body() dto: OrganizerStatusDto) { return this.admin.setOrganizerStatus(id, dto.status); }
  @Patch('users/:id/active')
  active(@Param('id', ParseUUIDPipe) id: string, @Body() dto: ActiveDto) { return this.admin.setActive(id, dto.isActive); }
}

@Module({ controllers: [AdminController], providers: [AdminService] })
export class AdminModule {}
