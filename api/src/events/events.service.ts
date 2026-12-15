import { BadRequestException, ForbiddenException, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthUser } from '../common/decorators';
import { Event, EventStatus, OrganizerStatus, Ticket, TicketStatus, TicketType, User } from '../entities/entities';
import { UploadsService } from '../uploads/uploads.service';
import { CreateEventDto, ListEventsDto, UpdateEventDto } from './dto/event.dto';

@Injectable()
export class EventsService {
  constructor(
    @InjectRepository(Event) private events: Repository<Event>,
    @InjectRepository(Ticket) private tickets: Repository<Ticket>,
    @InjectRepository(User) private users: Repository<User>,
    private uploads: UploadsService,
  ) {}

  async list(q: ListEventsDto) {
    const page = q.page ?? 1;
    const limit = q.limit ?? 12;
    const qb = this.events
      .createQueryBuilder('e')
      .leftJoinAndSelect('e.ticketTypes', 't')
      .where('e.status = :published', { published: EventStatus.PUBLISHED });

    if (q.search) qb.andWhere('(e.title ILIKE :term OR e.description ILIKE :term)', { term: `%${q.search}%` });
    if (q.city) qb.andWhere('e.city ILIKE :city', { city: `%${q.city}%` });
    if (q.date) {
      qb.andWhere(`(e.starts_at AT TIME ZONE 'Africa/Addis_Ababa')::date = :date`, { date: q.date.slice(0, 10) });
    } else {
      qb.andWhere('e.ends_at >= now()'); // hide past events by default
    }

    const [items, total] = await qb
      .orderBy('e.startsAt', 'ASC')
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();
    return { items, total, page, limit };
  }

  async findPublic(id: string) {
    const ev = await this.events.findOne({ where: { id, status: EventStatus.PUBLISHED }, relations: { ticketTypes: true } });
    if (!ev) throw new NotFoundException('Event not found');
    ev.ticketTypes.sort((a, b) => a.priceEtb - b.priceEtb);
    return ev;
  }

  mine(user: AuthUser) {
    return this.events.find({
      where: { organizerId: user.id },
      relations: { ticketTypes: true },
      order: { startsAt: 'DESC' },
    });
  }

  async assertOwner(eventId: string, user: AuthUser) {
    const ev = await this.events.findOne({ where: { id: eventId } });
    if (!ev) throw new NotFoundException('Event not found');
    if (ev.organizerId !== user.id) throw new ForbiddenException('Not your event');
    return ev;
  }

  private checkDates(startsAt: Date, endsAt: Date) {
    if (endsAt <= startsAt) throw new BadRequestException('endsAt must be after startsAt');
  }

  async create(user: AuthUser, dto: CreateEventDto) {
    const u = await this.users.findOneByOrFail({ id: user.id });
    if (u.organizerStatus !== OrganizerStatus.APPROVED) {
      throw new ForbiddenException('Your organizer account is not approved yet');
    }
    const startsAt = new Date(dto.startsAt);
    const endsAt = new Date(dto.endsAt);
    this.checkDates(startsAt, endsAt);
    return this.events.save(
      this.events.create({ ...dto, startsAt, endsAt, imageUrl: null, organizerId: user.id, status: EventStatus.DRAFT }),
    );
  }

  async update(user: AuthUser, id: string, dto: UpdateEventDto) {
    const ev = await this.assertOwner(id, user);
    if (ev.status === EventStatus.CANCELLED) throw new BadRequestException('Event is cancelled');
    const { startsAt, endsAt, status, ...rest } = dto;
    Object.assign(ev, rest);
    if (startsAt) ev.startsAt = new Date(startsAt);
    if (endsAt) ev.endsAt = new Date(endsAt);
    this.checkDates(ev.startsAt, ev.endsAt);
    // a published event stays published; only DRAFT <-> PENDING moves are allowed here
    if (status && ev.status !== EventStatus.PUBLISHED) ev.status = status;
    return this.events.save(ev);
  }

  /** Replace the event poster. Ownership first, then the (expensive) image work. */
  async setImage(user: AuthUser, id: string, file: Express.Multer.File | undefined) {
    if (!file) throw new BadRequestException('Attach an image in the "file" field');
    const ev = await this.assertOwner(id, user);
    const previous = ev.imageUrl;
    ev.imageUrl = await this.uploads.saveImage(file.buffer);
    const saved = await this.events.save(ev);
    await this.uploads.remove(previous);
    return saved;
  }

  async cancel(user: AuthUser, id: string) {
    const ev = await this.assertOwner(id, user);
    ev.status = EventStatus.CANCELLED;
    return this.events.save(ev);
  }

  async attendance(user: AuthUser, id: string) {
    await this.assertOwner(id, user);
    const types = await this.events.manager.find(TicketType, { where: { eventId: id } });
    const sold = types.reduce((n, t) => n + t.quantitySold, 0);
    const checkedIn = await this.tickets.count({ where: { eventId: id, status: TicketStatus.USED } });
    const revenue = types.reduce((n, t) => n + t.quantitySold * t.priceEtb, 0);
    return {
      eventId: id,
      sold,
      checkedIn,
      revenueEtb: revenue,
      byType: types.map((t) => ({ id: t.id, name: t.name, sold: t.quantitySold, total: t.quantityTotal })),
    };
  }
}
