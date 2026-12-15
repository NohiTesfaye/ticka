import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import {
  ConnectedSocket, MessageBody, SubscribeMessage, WebSocketGateway, WebSocketServer, WsException,
} from '@nestjs/websockets';
import { SkipThrottle } from '@nestjs/throttler';
import { isUUID } from 'class-validator';
import { Server, Socket } from 'socket.io';
import { In, Repository } from 'typeorm';
import { Public } from '../common/decorators';
import { TicketType } from '../entities/entities';

export interface StockPayload {
  eventId: string;
  types: { id: string; quantitySold: number; quantityTotal: number }[];
}
const room = (eventId: string) => `event:${eventId}`;

/**
 * Live "tickets left" counter.
 * Why a WebSocket and not polling: the server PUSHES only when stock actually changes,
 * so 1000 people looking at one event cost nothing until somebody buys.
 *
 * The data is public (same as GET /events), so no auth. @Public/@SkipThrottle opt this class out of
 * the global HTTP guards, which would otherwise try to read an HTTP request from a socket message.
 * Browsers are limited to WEB_URL (checked per connection so the env var is read at runtime).
 */
@Public()
@SkipThrottle()
@Injectable()
@WebSocketGateway({
  namespace: '/stock',
  cors: {
    origin: (origin: string | undefined, cb: (err: Error | null, allow?: boolean) => void) =>
      cb(null, !origin || origin === (process.env.WEB_URL ?? 'http://localhost:3000')),
  },
})
export class StockGateway {
  private readonly log = new Logger(StockGateway.name);
  @WebSocketServer() server?: Server;

  constructor(@InjectRepository(TicketType) private types: Repository<TicketType>) {}

  /** Client says {eventId}; we put it in that event's room and reply with the current numbers. */
  @SubscribeMessage('watch')
  async watch(@ConnectedSocket() client: Socket, @MessageBody() body: { eventId?: unknown }) {
    if (typeof body?.eventId !== 'string' || !isUUID(body.eventId)) throw new WsException('eventId must be a UUID');
    await client.join(room(body.eventId));
    return { event: 'stock', data: await this.snapshot(body.eventId) };
  }

  /** Called by OrdersService after stock changes (reserve / cancel / expire). */
  async publishForTicketTypes(ticketTypeIds: string[]) {
    if (!this.server || ticketTypeIds.length === 0) return;
    const rows = await this.types.find({ where: { id: In(ticketTypeIds) } });
    for (const eventId of new Set(rows.map((r) => r.eventId))) {
      this.server.to(room(eventId)).emit('stock', await this.snapshot(eventId));
    }
  }

  private async snapshot(eventId: string): Promise<StockPayload> {
    const rows = await this.types.find({ where: { eventId } });
    return {
      eventId,
      types: rows.map((t) => ({ id: t.id, quantitySold: t.quantitySold, quantityTotal: t.quantityTotal })),
    };
  }
}
