import { ApiProperty } from '@nestjs/swagger';
import { IsBoolean, IsIn } from 'class-validator';
import { EventStatus, OrganizerStatus } from '../entities/entities';

export class EventStatusDto {
  @ApiProperty({ enum: [EventStatus.PUBLISHED, EventStatus.DRAFT, EventStatus.CANCELLED] })
  @IsIn([EventStatus.PUBLISHED, EventStatus.DRAFT, EventStatus.CANCELLED]) status: EventStatus;
}

export class OrganizerStatusDto {
  @ApiProperty({ enum: [OrganizerStatus.APPROVED, OrganizerStatus.REJECTED] })
  @IsIn([OrganizerStatus.APPROVED, OrganizerStatus.REJECTED]) status: OrganizerStatus;
}

export class ActiveDto {
  @ApiProperty() @IsBoolean() isActive: boolean;
}
