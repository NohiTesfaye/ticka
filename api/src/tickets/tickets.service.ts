import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { randomUUID } from 'crypto';
import { EntityManager, Repository } from 'typeorm';
import { signToken } from '../common/qr-token';
import { Order, OrderItem, Ticket, TicketStatus } from '../entities/entities';

@Injectable()
export class TicketsService {
  constructor(@InjectRepository(Ticket) private repo: Repository<Ticket>, private cfg: ConfigService) {}

  /** One ticket row per seat, each with a signed qr_token. Runs inside the caller's transaction. */
  async issueForOrder(m: EntityManager, order: Order) {
    const secret = this.cfg.getOrThrow<string>('QR_SECRET');
    const items = await m.find(OrderItem, { where: { orderId: order.id }, relations: { ticketType: true } });
    const rows: Ticket[] = [];
    for (const it of items) {
      for (let i = 0; i < it.quantity; i++) {
        const id = randomUUID();
        rows.push(
          m.create(Ticket, {
            id,
            orderItemId: it.id,
            eventId: it.ticketType.eventId,
            ownerId: order.userId,
            qrToken: signToken(id, it.ticketType.eventId, secret),
            status: TicketStatus.VALID,
          }),
        );
      }
    }
    return m.save(rows);
  }

  mine(ownerId: string) {
    return this.repo.find({
      where: { ownerId },
      relations: { event: true, orderItem: { ticketType: true } },
      order: { createdAt: 'DESC' },
    });
  }
}
