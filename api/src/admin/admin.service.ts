import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import {
  Event, EventStatus, Order, OrderStatus, OrganizerStatus, Role, Ticket, TicketStatus, User,
} from '../entities/entities';
import { UsersService } from '../users/users.service';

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
      .getRawOne<{ sum: string }>();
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
      revenueEtb: Number(rev?.sum ?? 0),
    };
  }

  async listUsers() {
    const rows = await this.users.find({ order: { createdAt: 'DESC' }, take: 200 });
    return rows.map(UsersService.sanitize);
  }

  async organizers(status?: OrganizerStatus) {
    const rows = await this.users.find({
      where: { role: Role.ORGANIZER, ...(status ? { organizerStatus: status } : {}) },
      order: { createdAt: 'DESC' },
    });
    return rows.map(UsersService.sanitize);
  }

  async listEvents(status?: EventStatus) {
    const rows = await this.events.find({
      where: status ? { status } : {},
      relations: { organizer: true, ticketTypes: true },
      order: { createdAt: 'DESC' },
    });
    // never leak the organizer's password hash: only expose id/name/email
    return rows.map((e) => ({ ...e, organizer: e.organizer && { id: e.organizer.id, name: e.organizer.name, email: e.organizer.email } }));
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
