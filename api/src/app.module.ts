import { Global, MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_FILTER, APP_GUARD, APP_INTERCEPTOR } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { TypeOrmModule } from '@nestjs/typeorm';
import { SnakeNamingStrategy } from 'typeorm-naming-strategies';
import { AdminModule } from './admin/admin.module';
import { AiModule } from './ai/ai.module';
import { AuthModule } from './auth/auth.module';
import { AllExceptionsFilter } from './common/filters/all-exceptions.filter';
import { JwtAuthGuard } from './common/guards/jwt-auth.guard';
import { RolesGuard } from './common/guards/roles.guard';
import { TimingInterceptor } from './common/interceptors/timing.interceptor';
import { RequestIdMiddleware } from './common/middleware/request-id.middleware';
import { ALL_ENTITIES } from './entities/entities';
import { EventsModule } from './events/events.module';
import { OrdersModule } from './orders/orders.module';
import { PaymentsModule } from './payments/payments.module';
import { RealtimeModule } from './realtime/realtime.module';
import { TicketTypesModule } from './ticket-types/ticket-types.module';
import { TicketsModule } from './tickets/tickets.module';
import { UsersModule } from './users/users.module';

// Makes every repository injectable everywhere (less boilerplate)
@Global()
@Module({ imports: [TypeOrmModule.forFeature(ALL_ENTITIES)], exports: [TypeOrmModule] })
class DbModule {}

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../.env'] }),
    TypeOrmModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => ({
        type: 'postgres',
        url: cfg.get('DATABASE_URL', 'postgres://tikka:tikka@localhost:5432/tikka'),
        entities: ALL_ENTITIES,
        namingStrategy: new SnakeNamingStrategy(),
        synchronize: true, // v1 shortcut — switch to migrations before production
        retryAttempts: 10,
        retryDelay: 2000,
      }),
    }),
    // Global rate limit per client IP; stricter limits are set per-route with @Throttle()
    ThrottlerModule.forRootAsync({
      inject: [ConfigService],
      useFactory: (cfg: ConfigService) => [{ ttl: 60_000, limit: Number(cfg.get('THROTTLE_LIMIT', 120)) }],
    }),
    DbModule,
    UsersModule,
    AuthModule,
    EventsModule,
    TicketTypesModule,
    TicketsModule,
    PaymentsModule,
    OrdersModule,
    AdminModule,
    AiModule,
    RealtimeModule,
  ],
  providers: [
    // guards run in this order: throttle -> authenticate -> authorize (role)
    { provide: APP_GUARD, useClass: ThrottlerGuard },
    { provide: APP_GUARD, useClass: JwtAuthGuard }, // everything is private unless @Public()
    { provide: APP_GUARD, useClass: RolesGuard },
    { provide: APP_INTERCEPTOR, useClass: TimingInterceptor },
    { provide: APP_FILTER, useClass: AllExceptionsFilter },
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer) {
    consumer.apply(RequestIdMiddleware).forRoutes('*');
  }
}
