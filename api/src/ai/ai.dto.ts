import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsOptional, IsString, MaxLength, MinLength } from 'class-validator';

// Length limits double as cost control AND as a (small) prompt-injection surface limiter
export class GenerateDescriptionDto {
  @ApiProperty({ example: 'Addis Jazz Night' }) @IsString() @MinLength(3) @MaxLength(120) title: string;
  @ApiProperty({ example: 'Addis Ababa' }) @IsString() @MinLength(2) @MaxLength(80) city: string;
  @ApiPropertyOptional({ example: 'Fendika Cultural Center' }) @IsOptional() @IsString() @MaxLength(80) venue?: string;
  @ApiPropertyOptional({ example: 'live band, Ethiopian food, doors 6 PM' })
  @IsOptional() @IsString() @MaxLength(300) highlights?: string;
}
