import { IsEmail, IsString, IsNotEmpty, IsOptional } from 'class-validator';

export class CriarClienteDto {
  @IsString()
  @IsNotEmpty()
  nome: string;

  @IsOptional()
  @IsString()
  telefone?: string;

  @IsOptional()
  @IsEmail({}, { message: 'Informe um e-mail válido.' })
  email?: string;

  @IsOptional()
  @IsString()
  observacoes?: string;
}
