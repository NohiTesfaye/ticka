import { Body, Controller, Delete, Get, Param, ParseUUIDPipe, Post } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { AuthUser, CurrentUser, Roles } from '../common/decorators';
import { Role } from '../entities/entities';
import { CreateOrderDto } from './dto/order.dto';
import { OrdersService } from './orders.service';

@ApiTags('orders')
@Roles(Role.ATTENDEE, Role.ORGANIZER)
@Controller('orders')
export class OrdersController {
  constructor(private orders: OrdersService) {}

  @Post() create(@CurrentUser() u: AuthUser, @Body() dto: CreateOrderDto) { return this.orders.create(u.id, dto); }
  @Get('mine') mine(@CurrentUser() u: AuthUser) { return this.orders.mine(u.id); }
  @Delete(':id') cancel(@CurrentUser() u: AuthUser, @Param('id', ParseUUIDPipe) id: string) {
    return this.orders.cancel(u.id, id);
  }
}
