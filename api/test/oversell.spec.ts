/**
 * Needs a running Postgres (docker compose up -d db) — set DATABASE_URL, JWT_SECRET, QR_SECRET.
 * Fires 25 concurrent orders at a ticket type with only 5 seats: exactly 5 must win.
 */
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { Event, EventStatus, OrganizerStatus, Role, TicketType, User } from '../src/entities/entities';
import { OrdersService } from '../src/orders/orders.service';

process.env.JWT_SECRET ||= 'test-jwt';
process.env.QR_SECRET ||= 'test-qr';

describe('overselling', () => {
  let ds: DataSource;
  let orders: OrdersService;
  let close: () => Promise<void>;

  beforeAll(async () => {
    const mod = await Test.createTestingModule({ imports: [AppModule] }).compile();
    const app = mod.createNestApplication();
    await app.init();
    ds = app.get(DataSource);
    orders = app.get(OrdersService);
    close = () => app.close();
  });
  afterAll(async () => close());

  it('never sells more than quantity_total', async () => {
    const tag = randomUUID().slice(0, 8);
    const org = await ds.getRepository(User).save({
      name: 'Org', email: `org-${tag}@t.et`, passwordHash: 'x', role: Role.ORGANIZER, organizerStatus: OrganizerStatus.APPROVED,
    } as User);
    const buyer = await ds.getRepository(User).save({
      name: 'Buyer', email: `buyer-${tag}@t.et`, passwordHash: 'x', role: Role.ATTENDEE, organizerStatus: null,
    } as User);
    const ev = await ds.getRepository(Event).save({
      organizerId: org.id, title: 'Race', description: 'concurrency test event', venue: 'v', city: 'c',
      startsAt: new Date(Date.now() + 86400000), endsAt: new Date(Date.now() + 90000000),
      imageUrl: null, status: EventStatus.PUBLISHED,
    } as Event);
    const tt = await ds.getRepository(TicketType).save({
      eventId: ev.id, name: 'Only5', priceEtb: 100, quantityTotal: 5, quantitySold: 0, saleEndsAt: null,
    } as TicketType);

    const results = await Promise.allSettled(
      Array.from({ length: 25 }, () => orders.create(buyer.id, { items: [{ ticketTypeId: tt.id, quantity: 1 }] })),
    );
    const won = results.filter((r) => r.status === 'fulfilled').length;
    const sold = (await ds.getRepository(TicketType).findOneByOrFail({ id: tt.id })).quantitySold;

    expect(won).toBe(5);
    expect(sold).toBe(5);
  });
});
