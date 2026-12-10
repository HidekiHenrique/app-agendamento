import { Transform } from 'class-transformer';
import { IsEmail, IsNotEmpty, IsOptional, IsString, MaxLength, ValidateIf } from 'class-validator';
import { IsBrazilianPhone } from '../../common/phone';

/** Texto vazio vira null: é assim que a tela apaga um campo opcional. */
const emptyToNull = Transform(({ value }) =>
  typeof value === 'string' && value.trim() === '' ? null : value,
);

/** Edição de cliente: só os campos enviados mudam. */
export class UpdateClientDto {
  @Transform(({ value }) => (typeof value === 'string' ? value.trim() : value))
  @IsOptional()
  @IsString()
  @IsNotEmpty({ message: 'O nome é obrigatório.' })
  @MaxLength(100)
  name?: string;

  @IsBrazilianPhone()
  phone?: string | null;

  @emptyToNull
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  @MaxLength(200)
  email?: string | null;

  @emptyToNull
  @ValidateIf((_, value) => value !== null && value !== undefined)
  @IsString()
  @MaxLength(1000)
  notes?: string | null;
}
