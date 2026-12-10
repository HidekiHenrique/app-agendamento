import { Type } from 'class-transformer';
import { IsEnum, IsInt, IsOptional, IsString, Min } from 'class-validator';
import { AppointmentStatus } from '@prisma/client';

/** GET /appointments/history: todos os filtros são opcionais. */
export class HistoryQueryDto {
  /** "AAAA-MM-DD"; validado em rangeBounds/dayBounds. */
  @IsOptional()
  @IsString()
  from?: string;

  @IsOptional()
  @IsString()
  to?: string;

  @IsOptional()
  @IsEnum(AppointmentStatus, { message: 'Status inválido.' })
  status?: AppointmentStatus;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Cliente inválida.' })
  @Min(1, { message: 'Cliente inválida.' })
  clientId?: number;

  @IsOptional()
  @Type(() => Number)
  @IsInt({ message: 'Página inválida.' })
  @Min(1, { message: 'Página inválida.' })
  page?: number;
}
