import { IsEmail, IsNotEmpty, IsString, MaxLength } from 'class-validator';
import { IsBrazilianPhone } from '../../common/phone';
import { IsNewPassword } from './password.rules';

export class SignupDto {
  @IsString()
  @IsNotEmpty({ message: 'O nome é obrigatório.' })
  @MaxLength(100)
  name: string;

  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  @MaxLength(200)
  email: string;

  @IsNewPassword()
  password: string;

  @IsBrazilianPhone()
  phone?: string | null;
}
