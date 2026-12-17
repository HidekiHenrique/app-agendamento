import { IsBoolean, IsDateString, IsInt, IsOptional, IsPositive, IsString, MaxLength } from 'class-validator';

/** Agendamento feito pelo próprio cliente (o cliente vem do token). */
export class CreateOwnAppointmentDto {
  @IsInt()
  @IsPositive()
  treatmentId: number;

  @IsDateString()
  startsAt: string; // ex: "2026-07-28T14:00:00" (horário do salão)

  @IsOptional()
  @IsString()
  @MaxLength(1000)
  notes?: string;
}

/** Agendamento feito pela administradora para um cliente. */
export class CreateAppointmentDto extends CreateOwnAppointmentDto {
  @IsInt()
  @IsPositive()
  clientId: number;

  /** Encaixe: aceita sobrepor outros atendimentos (bloqueios continuam valendo). */
  @IsOptional()
  @IsBoolean()
  allowOverlap?: boolean;
}
