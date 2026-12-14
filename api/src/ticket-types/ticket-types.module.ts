import { Body, Controller, Injectable, Module, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiProperty, ApiPropertyOptional, ApiTags } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { IsDateString, IsInt, IsNumber, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';
import { Repository } from 'typeorm';
import { AuthUser, CurrentUser, Roles } from '../common/decorators';
import { Role, TicketType } from '../entities/entities';
import { EventsModule } from '../events/events.module';
import { EventsService } from '../events/events.service';

export class CreateTicketTypeDto {
  @ApiProperty({ example: 'VIP' }) @IsString() @MinLength(2) name: string;
  @ApiProperty({ example: 500 }) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) priceEtb: number;
  @ApiProperty({ example: 100 }) @IsInt() @Min(1) @Max(100000) quantityTotal: number;
  @ApiPropertyOptional() @IsOptional() @IsDateString() saleEndsAt?: string;
}

@Injectable()
export class TicketTypesService {
  constructor(@InjectRepository(TicketType) private repo: Repository<TicketType>, private events: EventsService) {}

  async add(user: AuthUser, eventId: string, dto: CreateTicketTypeDto) {
    await this.events.assertOwner(eventId, user);
    return this.repo.save(
      this.repo.create({ ...dto, eventId, saleEndsAt: dto.saleEndsAt ? new Date(dto.saleEndsAt) : null }),
    );
  }
}

@ApiTags('ticket-types')
@Controller('events')
export class TicketTypesController {
  constructor(private svc: TicketTypesService) {}

  @Roles(Role.ORGANIZER) @Post(':id/ticket-types')
  add(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string, @Body() dto: CreateTicketTypeDto) {
    return this.svc.add(u, id, dto);
  }
}

@Module({ imports: [EventsModule], controllers: [TicketTypesController], providers: [TicketTypesService] })
export class TicketTypesModule {}
