import { IsBoolean, IsEnum, IsOptional, ValidateIf } from 'class-validator';
import { AppointmentStatus, PaymentMethod } from '@prisma/client';

export class UpdateStatusDto {
  @IsEnum(AppointmentStatus, { message: 'Status inválido.' })
  status: AppointmentStatus;

  /** Obrigatória ao concluir; nos outros status é ignorada. */
  @ValidateIf((data: UpdateStatusDto) => data.status === 'completed')
  @IsEnum(PaymentMethod, { message: 'Escolha a forma de pagamento.' })
  paymentMethod?: PaymentMethod;

  /** Ao reativar: aceita sobrepor outros atendimentos (encaixe). */
  @IsOptional()
  @IsBoolean()
  allowOverlap?: boolean;
}
