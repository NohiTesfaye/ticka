import { ConflictException, Inject, Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { Order, OrderStatus, Payment, User } from '../entities/entities';
import { TicketsService } from '../tickets/tickets.service';
import { PAYMENT_PROVIDER, PaymentProvider, RawResponse } from './providers';

@Injectable()
export class PaymentsService {
  constructor(
    @Inject(PAYMENT_PROVIDER) public provider: PaymentProvider,
    @InjectRepository(Payment) private payments: Repository<Payment>,
    @InjectRepository(Order) private orders: Repository<Order>,
    private tickets: TicketsService,
    private ds: DataSource,
  ) {}

  /** Start a payment for a PENDING order. */
  async start(order: Order, user: User) {
    const txRef = `tk-${order.id}`; // <= 50 chars (Chapa limit)
    const res = await this.provider.initiate({
      txRef, amount: order.totalEtb, email: user.email, name: user.name, orderId: order.id,
    });
    await this.payments.save(
      this.payments.create({
        orderId: order.id,
        provider: this.provider.name,
        txRef,
        status: 'PENDING',
        rawPayload: { checkoutUrl: res.checkoutUrl ?? null, init: res.raw ?? null },
      }),
    );
    await this.orders.update(order.id, { paymentRef: txRef });
    return { provider: this.provider.name, txRef, checkoutUrl: res.checkoutUrl ?? null };
  }

  /** Mark order PAID and issue tickets — idempotent, safe to call twice (webhook retries). */
  async confirm(txRef: string, raw?: RawResponse) {
    return this.ds.transaction(async (m) => {
      const payment = await m.findOne(Payment, { where: { txRef } });
      if (!payment) throw new NotFoundException('Unknown payment');
      // lock the order first (same lock order as OrdersService.release => no deadlocks)
      const order = await m.findOne(Order, { where: { id: payment.orderId }, lock: { mode: 'pessimistic_write' } });
      if (order.status === OrderStatus.PAID) return order;
      if (order.status !== OrderStatus.PENDING) throw new ConflictException(`Order is ${order.status}`);

      payment.status = 'SUCCESS';
      payment.rawPayload = { ...(payment.rawPayload ?? {}), confirmation: raw ?? null };
      await m.save(payment);
      order.status = OrderStatus.PAID;
      await m.save(order);
      await this.tickets.issueForOrder(m, order);
      return order;
    });
  }
}
