import { Module } from '@nestjs/common';
import { UploadsModule } from '../uploads/uploads.module';
import { EventsController } from './events.controller';
import { EventsService } from './events.service';

@Module({
  imports: [UploadsModule],
  controllers: [EventsController],
  providers: [EventsService],
  exports: [EventsService],
})
export class EventsModule {}
