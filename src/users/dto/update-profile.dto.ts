import {
  ArrayMaxSize,
  ArrayMinSize,
  IsArray,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';

export class UpdateProfileDto {
  @IsString()
  name!: string;

  @IsInt()
  @Min(18)
  age!: number;

  @IsString()
  gender!: string;

  @IsArray()
  @IsString({ each: true })
  interestedIn!: string[];

  @IsOptional()
  @IsString()
  @MaxLength(500)
  bio?: string;

  @IsArray()
  @ArrayMinSize(1)
  @ArrayMaxSize(6)
  @IsString({ each: true })
  @MaxLength(12_000_000, { each: true })
  photos!: string[];
}
