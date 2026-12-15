import {
  BadGatewayException, BadRequestException, ConflictException, ForbiddenException, Injectable,
  Logger, NotFoundException, OnModuleDestroy, OnModuleInit,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, LessThan, Repository } from 'typeorm';
import { EventStatus, Order, OrderItem, OrderStatus, Payment, TicketType, User } from '../entities/entities';
import { PaymentsService } from '../payments/payments.service';
import { StockGateway } from '../realtime/stock.gateway';
import { CreateOrderDto } from './dto/order.dto';

@Injectable()
export class OrdersService implements OnModuleInit, OnModuleDestroy {
  private log = new Logger('Orders');
  private timer?: NodeJS.Timeout;

  constructor(
    @InjectRepository(Order) private orders: Repository<Order>,
    @InjectRepository(User) private users: Repository<User>,
    private payments: PaymentsService,
    private stock: StockGateway,
    private ds: DataSource,
    private cfg: ConfigService,
  ) {}

  onModuleInit() {
    this.timer = setInterval(() => this.expireStale().catch((e) => this.log.error(e)), 60_000);
    this.timer.unref?.();
  }
  onModuleDestroy() { clearInterval(this.timer); }

  async create(userId: string, dto: CreateOrderDto) {
    // merge duplicate lines, sort ids so concurrent orders lock rows in the same order
    const merged = new Map<string, number>();
    for (const i of dto.items) merged.set(i.ticketTypeId, (merged.get(i.ticketTypeId) ?? 0) + i.quantity);
    const lines = [...merged.entries()].sort(([a], [b]) => a.localeCompare(b));

    const order = await this.ds.transaction(async (m) => {
      let total = 0;
      const items: Partial<OrderItem>[] = [];
      for (const [ticketTypeId, rawQty] of lines) {
        const qty = Number(rawQty);
        if (!Number.isInteger(qty) || qty < 1 || qty > 20) throw new BadRequestException('Invalid quantity');
        const tt = await m.findOne(TicketType, { where: { id: ticketTypeId }, relations: { event: true } });
        if (!tt) throw new NotFoundException('Ticket type not found');
        if (tt.event.status !== EventStatus.PUBLISHED || tt.event.endsAt < new Date()) {
          throw new BadRequestException(`"${tt.event.title}" is not on sale`);
        }
        if (tt.saleEndsAt && tt.saleEndsAt < new Date()) throw new BadRequestException(`Sales for ${tt.name} have closed`);

        // Atomic stock reservation: the WHERE guard makes overselling impossible, even under concurrency
        const res = await m
          .createQueryBuilder()
          .update(TicketType)
          .set({ quantitySold: () => `quantity_sold + ${qty}` })
          .where('id = :id AND quantity_sold + :qty <= quantity_total', { id: ticketTypeId, qty })
          .execute();
        if (!res.affected) throw new ConflictException(`Not enough ${tt.name} tickets left`);

        total += tt.priceEtb * qty;
        items.push({ ticketTypeId, quantity: qty, unitPriceEtb: tt.priceEtb });
      }
      const saved = await m.save(m.create(Order, { userId, totalEtb: total, status: OrderStatus.PENDING }));
      await m.save(items.map((i) => m.create(OrderItem, { ...i, orderId: saved.id })));
      return saved;
    });

    this.publishStock([...merged.keys()]); // seats just got reserved => push new numbers to watchers

    try {
      const user = await this.users.findOneByOrFail({ id: userId });
      const payment = await this.payments.start(order, user);
      return { order: { ...order, paymentRef: payment.txRef }, payment };
    } catch (e) {
      this.log.error(e);
      await this.release(order.id, OrderStatus.FAILED); // give the stock back
      throw new BadGatewayException('Could not start payment, please try again');
    }
  }

  mine(userId: string) {
    return this.orders.find({
      where: { userId },
      relations: { items: { ticketType: { event: true } }, payments: true },
      order: { createdAt: 'DESC' },
    });
  }

  async cancel(userId: string, orderId: string) {
    const order = await this.orders.findOneBy({ id: orderId });
    if (!order) throw new NotFoundException('Order not found');
    if (order.userId !== userId) throw new ForbiddenException('Not your order');
    if (order.status !== OrderStatus.PENDING) throw new BadRequestException('Only unpaid orders can be cancelled');
    await this.release(orderId, OrderStatus.FAILED);
    return { ok: true };
  }

  /** Give reserved stock back and close a still-PENDING order. */
  async release(orderId: string, status: OrderStatus.FAILED | OrderStatus.EXPIRED) {
    let released: string[] = [];
    await this.ds.transaction(async (m) => {
      const order = await m.findOne(Order, { where: { id: orderId }, lock: { mode: 'pessimistic_write' } });
      if (!order || order.status !== OrderStatus.PENDING) return; // already paid / closed
      const items = await m.find(OrderItem, { where: { orderId } });
      released = items.map((i) => i.ticketTypeId);
      for (const it of items) {
        await m
          .createQueryBuilder()
          .update(TicketType)
          .set({ quantitySold: () => `quantity_sold - ${Number(it.quantity)}` })
          .where('id = :id', { id: it.ticketTypeId })
          .execute();
      }
      order.status = status;
      await m.save(order);
      await m.update(Payment, { orderId }, { status: 'FAILED' });
    });
    this.publishStock(released); // seats are back on sale
  }

  /** Fire-and-forget: a failed broadcast must never fail a purchase. */
  private publishStock(ticketTypeIds: string[]) {
    this.stock.publishForTicketTypes(ticketTypeIds).catch((e) => this.log.warn(`stock broadcast failed: ${e.message}`));
  }

  async expireStale() {
    const ttl = Number(this.cfg.get('ORDER_TTL_MINUTES', 15));
    const stale = await this.orders.find({
      where: { status: OrderStatus.PENDING, createdAt: LessThan(new Date(Date.now() - ttl * 60_000)) },
      take: 100,
    });
    for (const o of stale) await this.release(o.id, OrderStatus.EXPIRED);
    if (stale.length) this.log.log(`Expired ${stale.length} unpaid order(s)`);
  }
}
