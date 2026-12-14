import { Module } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { TicketsModule } from '../tickets/tickets.module';
import { PaymentsController } from './payments.controller';
import { PaymentsService } from './payments.service';
import { ChapaProvider, MockProvider, PAYMENT_PROVIDER } from './providers';

@Module({
  imports: [TicketsModule],
  controllers: [PaymentsController],
  providers: [
    MockProvider,
    ChapaProvider,
    {
      // switching providers = one env var
      provide: PAYMENT_PROVIDER,
      inject: [ConfigService, MockProvider, ChapaProvider],
      useFactory: (cfg: ConfigService, mock: MockProvider, chapa: ChapaProvider) =>
        cfg.get('PAYMENT_PROVIDER', 'MOCK').toUpperCase() === 'CHAPA' ? chapa : mock,
    },
    PaymentsService,
  ],
  exports: [PaymentsService],
})
export class PaymentsModule {}
