import { IsInt, IsNumber, IsNotEmpty, IsPositive, IsString, Max, MaxLength } from 'class-validator';

export class CreateTreatmentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @IsInt()
  @IsPositive()
  @Max(600)
  durationMin: number;

  @IsNumber({ maxDecimalPlaces: 2 }, { message: 'O valor deve ter no máximo 2 casas decimais.' })
  @IsPositive()
  @Max(100_000)
  price: number;
}
