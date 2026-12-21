import { Transform } from 'class-transformer';
import { IsBoolean, IsIn, IsNotEmpty, IsString, IsUUID, MaxLength } from 'class-validator';
import type { DisplaySettings } from '../../../shared/types';

export class CreateCandidateDto {
  @Transform(({ value }) => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value)
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  firstName: string;

  @Transform(({ value }) => typeof value === 'string' ? value.trim().replace(/\s+/g, ' ') : value)
  @IsString()
  @IsNotEmpty()
  @MaxLength(60)
  lastName: string;
}

export class CastVoteDto {
  @IsUUID()
  candidateId: string;
}

export class UpdateDisplayDto {
  @IsIn(['showRanking', 'showQr'])
  field: keyof DisplaySettings;

  @IsBoolean()
  visible: boolean;
}
