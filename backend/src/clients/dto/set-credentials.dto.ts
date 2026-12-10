import { IsEmail, MaxLength } from 'class-validator';
import { IsNewPassword } from '../../auth/dto/password.rules';

export class SetCredentialsDto {
  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  @MaxLength(200)
  email: string;

  @IsNewPassword()
  password: string;
}
