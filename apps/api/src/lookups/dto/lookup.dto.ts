import { TransportKind } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Max,
  Min,
  MinLength,
} from 'class-validator';
import { Trim } from '../../common/validation';

const toBoolean = ({ value }: { value: unknown }) =>
  value === 'true' ? true : value === 'false' ? false : value;

export class SearchQueryDto {
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  search?: string;
}

export class KindQueryDto extends SearchQueryDto {
  @IsOptional()
  @IsEnum(TransportKind)
  kind?: TransportKind;

  /** Storage yards of one port / airport. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  portId?: number;
}

export class PortsQueryDto extends KindQueryDto {
  /** true = Egyptian ports / airports only, false = the rest of the world. */
  @IsOptional()
  @Transform(toBoolean)
  @IsBoolean()
  egyptian?: boolean;
}

export class NameDto {
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name!: string;
}

/** kind: required for carriers and storage yards. sortOrder: carriers. portId: storage yards. */
export class CreateLookupDto extends NameDto {
  @IsOptional()
  @IsEnum(TransportKind)
  kind?: TransportKind;

  @IsOptional()
  @IsInt()
  @Min(1)
  sortOrder?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  portId?: number;

  /** carriers: a forwarder (NVOCC), tracked on the line that carries its boxes */
  @IsOptional()
  @IsBoolean()
  isForwarder?: boolean;

  /** carriers: the tracking page, {no} becomes the container or bill number */
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(300)
  @Matches(/^https:\/\/\S+$/, { message: 'رابط التتبّع يبدأ بـ https://' })
  trackingUrl?: string;

  /** storage yards: the default سماح الحراسة, in days */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(365)
  storageFreeDays?: number;
}

export class UpdateLookupDto {
  /** false: stopped, off the pickers, kept on the old records */
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  sortOrder?: number;

  /** null detaches the yard from its port. */
  @IsOptional()
  @IsInt()
  @Min(1)
  portId?: number | null;

  /** carriers: a forwarder (NVOCC) */
  @IsOptional()
  @IsBoolean()
  isForwarder?: boolean;

  /** carriers: null clears the tracking page */
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(300)
  @Matches(/^https:\/\/\S+$/, { message: 'رابط التتبّع يبدأ بـ https://' })
  trackingUrl?: string | null;

  /** null: no default free days for this yard */
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(365)
  storageFreeDays?: number | null;
}

export class CreatePortDto extends NameDto {
  @IsEnum(TransportKind)
  kind!: TransportKind;

  /** UN/LOCODE for sea ports (EGALY), IATA for airports (CAI). */
  @IsOptional()
  @Trim()
  @Matches(/^([A-Z]{2}[A-Z0-9]{3}|[A-Z]{3})$/, {
    message: 'يجب أن يكون الكود UN/LOCODE (EGALY) أو IATA (CAI)',
  })
  code?: string;

  /** The trucking group (الإسكندرية, السخنة ...): it picks the transport supplier; null removes. */
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(60)
  transportGroup?: string | null;

  @IsInt()
  @Min(1)
  countryId!: number;
}

export class UpdatePortDto {
  /** false: stopped, off the pickers, kept on the old records */
  @IsOptional()
  @IsBoolean()
  isActive?: boolean;

  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(150)
  name?: string;

  @IsOptional()
  @Trim()
  @Matches(/^([A-Z]{2}[A-Z0-9]{3}|[A-Z]{3})$/, {
    message: 'يجب أن يكون الكود UN/LOCODE (EGALY) أو IATA (CAI)',
  })
  code?: string;

  /** The trucking group (الإسكندرية, السخنة ...): it picks the transport supplier; null removes. */
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(60)
  transportGroup?: string | null;
}
