import { BadRequestException, Body, Controller, ForbiddenException, HttpCode, Post, UsePipes, ValidationPipe } from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import { InjectRepository } from '@nestjs/typeorm';
import { SkipThrottle } from '@nestjs/throttler';
import { IsOptional, IsString, IsUUID } from 'class-validator';
import { Repository } from 'typeorm';
import { AuthUser, CurrentUser, Public, Roles } from '../common/decorators';
import { Order, ProviderName, Role } from '../entities/entities';
import { PaymentsService } from './payments.service';

class MockConfirmDto { @IsUUID() orderId: string; }

// Chapa sends many extra fields. We only read tx_ref, so for THIS route unknown fields are stripped, not rejected.
class ChapaWebhookDto {
  @IsOptional() @IsString() tx_ref?: string;
  @IsOptional() @IsString() trx_ref?: string;
}

@ApiTags('payments')
@Controller('payments')
export class PaymentsController {
  constructor(private payments: PaymentsService, @InjectRepository(Order) private orders: Repository<Order>) {}

  // Dev-only "Pay" button
  @Roles(Role.ATTENDEE, Role.ORGANIZER) @Post('mock/confirm') @HttpCode(200)
  async mockConfirm(@CurrentUser() u: AuthUser, @Body() dto: MockConfirmDto) {
    if (this.payments.provider.name !== ProviderName.MOCK) throw new BadRequestException('Mock payments are disabled');
    const order = await this.orders.findOneBy({ id: dto.orderId });
    if (!order || order.userId !== u.id) throw new ForbiddenException('Not your order');
    return this.payments.confirm(order.paymentRef, { mock: true });
  }

  @Public() @SkipThrottle() @Post('chapa/webhook') @HttpCode(200)
  @UsePipes(new ValidationPipe({ whitelist: true, forbidNonWhitelisted: false, transform: true }))
  async chapaWebhook(@Body() body: ChapaWebhookDto) {
    const txRef = body.tx_ref ?? body.trx_ref;
    if (!txRef) throw new BadRequestException('Missing tx_ref');
    const { success, raw } = await this.payments.provider.verify(txRef);
    if (!success) return { ok: false }; // not paid (yet) — do not issue tickets
    await this.payments.confirm(txRef, raw);
    return { ok: true };
  }
}
