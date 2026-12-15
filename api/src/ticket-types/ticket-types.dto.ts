import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsDateString, IsInt, IsNumber, IsOptional, IsString, Max, Min, MinLength } from 'class-validator';

export class CreateTicketTypeDto {
  @ApiProperty({ example: 'VIP' }) @IsString() @MinLength(2) name: string;
  @ApiProperty({ example: 500 }) @IsNumber({ maxDecimalPlaces: 2 }) @Min(0) priceEtb: number;
  @ApiProperty({ example: 100 }) @IsInt() @Min(1) @Max(100000) quantityTotal: number;
  @ApiPropertyOptional() @IsOptional() @IsDateString() saleEndsAt?: string;
}
