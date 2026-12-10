import { applyDecorators } from '@nestjs/common';
import { IsString, MaxLength, MinLength } from 'class-validator';

/** Regras de senha nova (cadastro e definição de login pela administradora). */
export const IsNewPassword = () =>
  applyDecorators(
    IsString(),
    MinLength(8, { message: 'A senha deve ter no mínimo 8 caracteres.' }),
    // bcrypt ignora o que passa de 72 bytes
    MaxLength(72, { message: 'A senha deve ter no máximo 72 caracteres.' }),
  );
