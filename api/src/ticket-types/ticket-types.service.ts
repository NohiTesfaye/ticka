import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuthUser } from '../common/decorators';
import { TicketType } from '../entities/entities';
import { EventsService } from '../events/events.service';
import { CreateTicketTypeDto } from './ticket-types.dto';

@Injectable()
export class TicketTypesService {
  constructor(@InjectRepository(TicketType) private repo: Repository<TicketType>, private events: EventsService) {}

  async add(user: AuthUser, eventId: string, dto: CreateTicketTypeDto) {
    await this.events.assertOwner(eventId, user); // ownership check lives in the service, not the controller
    return this.repo.save(this.repo.create({ ...dto, eventId, saleEndsAt: dto.saleEndsAt ? new Date(dto.saleEndsAt) : null }));
  }
}
