import { IsInt, IsNumber, IsNotEmpty, IsOptional, IsPositive, IsString, Max, MaxLength } from 'class-validator';

/**
 * Todos os campos são opcionais aqui porque é uma edição PARCIAL - dá pra
 * mudar só o preço, sem reenviar nome e duração de novo.
 */
export class UpdateTreatmentDto {
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name?: string;

  @IsOptional()
  @IsInt()
  @IsPositive()
  @Max(600)
  durationMin?: number;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'O valor deve ter no máximo 2 casas decimais.' })
  @IsPositive()
  @Max(100_000)
  price?: number;
}
