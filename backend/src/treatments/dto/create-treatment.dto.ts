import { IsInt, IsNotEmpty, IsPositive, IsString, Max, MaxLength } from 'class-validator';

export class CreateTreatmentDto {
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @IsInt()
  @IsPositive()
  @Max(600)
  durationMin: number;

  @IsPositive()
  @Max(100_000)
  price: number;
}
