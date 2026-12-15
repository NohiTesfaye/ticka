import { Logger } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import * as bcrypt from 'bcrypt';
import { DataSource } from 'typeorm';
import { AppModule } from './app.module';
import { Event, EventStatus, OrganizerStatus, Role, TicketType, User } from './entities/entities';

const PASSWORD = 'Password123!';
const day = 24 * 60 * 60 * 1000;

async function main() {
  const app = await NestFactory.createApplicationContext(AppModule);
  const ds = app.get(DataSource);
  const users = ds.getRepository(User);
  const events = ds.getRepository(Event);
  const types = ds.getRepository(TicketType);
  const passwordHash = await bcrypt.hash(PASSWORD, 10);

  const upsert = async (email: string, name: string, role: Role, organizerStatus: OrganizerStatus | null) =>
    (await users.findOneBy({ email })) ?? users.save(users.create({ email, name, role, organizerStatus, passwordHash }));

  await upsert('admin@tikka.et', 'Tikka Admin', Role.ADMIN, null);
  const org = await upsert('organizer@tikka.et', 'Selam Events', Role.ORGANIZER, OrganizerStatus.APPROVED);
  await upsert('attendee@tikka.et', 'Abebe Kebede', Role.ATTENDEE, null);

  if ((await events.count({ where: { organizerId: org.id } })) === 0) {
    const demo = [
      { title: 'Addis Jazz Night', city: 'Addis Ababa', venue: 'Fendika Cultural Center', in: 7,
        description: 'An evening of Ethio-jazz with live bands, food and drinks. Doors open at 6 PM.',
        types: [['Regular', 300, 150], ['VIP', 800, 30]] },
      { title: 'Tech Meetup Addis', city: 'Addis Ababa', venue: 'Ice Addis, Bole', in: 14,
        description: 'Talks and networking for developers, designers and founders building in Ethiopia.',
        types: [['Free-ish', 100, 200]] },
      { title: 'Bahir Dar Lake Festival', city: 'Bahir Dar', venue: 'Lake Tana Shore', in: 30,
        description: 'Music, boat rides and traditional food on the shores of Lake Tana. Bring sunscreen.',
        types: [['Day Pass', 500, 300], ['Weekend Pass', 1200, 100]] },
    ] as const;
    for (const d of demo) {
      const startsAt = new Date(Date.now() + d.in * day);
      const ev = await events.save(events.create({
        organizerId: org.id, title: d.title, description: d.description, venue: d.venue, city: d.city,
        startsAt, endsAt: new Date(startsAt.getTime() + 5 * 60 * 60 * 1000),
        imageUrl: null, status: EventStatus.PUBLISHED,
      }));
      for (const [name, price, qty] of d.types) {
        await types.save(types.create({ eventId: ev.id, name, priceEtb: price, quantityTotal: qty }));
      }
    }
  }
  new Logger('Seed').log(`Seeded. Demo password for all users: ${PASSWORD}`);
  await app.close();
}
main().catch((e) => { new Logger('Seed').error(e); process.exit(1); });
