import { ApiProperty, ApiPropertyOptional, PartialType } from '@nestjs/swagger';
import { Type } from 'class-transformer';
import { IsDateString, IsIn, IsInt, IsOptional, IsString, IsUrl, Max, MaxLength, Min, MinLength } from 'class-validator';
import { EventStatus } from '../../entities/entities';

export class CreateEventDto {
  @ApiProperty() @IsString() @MinLength(3) @MaxLength(120) title: string;
  @ApiProperty() @IsString() @MinLength(10) description: string;
  @ApiProperty() @IsString() @MinLength(2) venue: string;
  @ApiProperty() @IsString() @MinLength(2) city: string;
  @ApiProperty() @IsDateString() startsAt: string;
  @ApiProperty() @IsDateString() endsAt: string;
  @ApiPropertyOptional() @IsOptional() @IsUrl() imageUrl?: string;
}

export class UpdateEventDto extends PartialType(CreateEventDto) {
  // organizers can only move DRAFT <-> PENDING (submit for approval); admins publish
  @ApiPropertyOptional({ enum: [EventStatus.DRAFT, EventStatus.PENDING] })
  @IsOptional() @IsIn([EventStatus.DRAFT, EventStatus.PENDING]) status?: EventStatus;
}

export class ListEventsDto {
  @ApiPropertyOptional() @IsOptional() @IsString() search?: string;
  @ApiPropertyOptional() @IsOptional() @IsString() city?: string;
  @ApiPropertyOptional({ example: '2026-12-31' }) @IsOptional() @IsDateString() date?: string;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) page?: number;
  @ApiPropertyOptional() @IsOptional() @Type(() => Number) @IsInt() @Min(1) @Max(50) limit?: number;
}
