/** Needs Postgres. Proves the WebSocket push: a purchase in one place updates a watcher instantly. */
import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { randomUUID } from 'crypto';
import { io, Socket } from 'socket.io-client';
import { DataSource } from 'typeorm';
import { AppModule } from '../src/app.module';
import { Event, EventStatus, OrganizerStatus, Role, TicketType, User } from '../src/entities/entities';
import { OrdersService } from '../src/orders/orders.service';

process.env.JWT_SECRET ||= 'test-jwt';
process.env.QR_SECRET ||= 'test-qr';

describe('live stock over WebSocket', () => {
  let app: INestApplication;
  let socket: Socket;

  afterAll(async () => { socket?.disconnect(); await app?.close(); });

  it('pushes new numbers when a ticket is reserved and when the order is cancelled', async () => {
    app = (await Test.createTestingModule({ imports: [AppModule] }).compile()).createNestApplication();
    await app.listen(0);
    const ds = app.get(DataSource);
    const orders = app.get(OrdersService);
    const tag = randomUUID().slice(0, 8);

    const org = await ds.getRepository(User).save({ name: 'O', email: `o-${tag}@t.et`, passwordHash: 'x', role: Role.ORGANIZER, organizerStatus: OrganizerStatus.APPROVED } as User);
    const buyer = await ds.getRepository(User).save({ name: 'B', email: `b-${tag}@t.et`, passwordHash: 'x', role: Role.ATTENDEE, organizerStatus: null } as User);
    const ev = await ds.getRepository(Event).save({
      organizerId: org.id, title: 'Live', description: 'websocket test event', venue: 'v', city: 'c',
      startsAt: new Date(Date.now() + 864e5), endsAt: new Date(Date.now() + 9e7), imageUrl: null, status: EventStatus.PUBLISHED,
    } as Event);
    const tt = await ds.getRepository(TicketType).save({ eventId: ev.id, name: 'GA', priceEtb: 10, quantityTotal: 10, quantitySold: 0, saleEndsAt: null } as TicketType);

    const port = (app.getHttpServer().address() as { port: number }).port;
    socket = io(`http://localhost:${port}/stock`, { transports: ['websocket'] });
    const next = () => new Promise<{ types: { quantitySold: number }[] }>((res, rej) => {
      const t = setTimeout(() => rej(new Error('no stock event received')), 5000);
      socket.once('stock', (p) => { clearTimeout(t); res(p); });
    });

    const first = next();
    socket.emit('watch', { eventId: ev.id });
    expect((await first).types[0].quantitySold).toBe(0); // initial snapshot

    const afterBuy = next();
    const { order } = await orders.create(buyer.id, { items: [{ ticketTypeId: tt.id, quantity: 3 }] });
    expect((await afterBuy).types[0].quantitySold).toBe(3); // pushed, no polling

    const afterCancel = next();
    await orders.cancel(buyer.id, order.id);
    expect((await afterCancel).types[0].quantitySold).toBe(0); // seats back on sale
  });
});
