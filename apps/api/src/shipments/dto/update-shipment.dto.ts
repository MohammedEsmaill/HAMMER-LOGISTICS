import { OmitType, PartialType } from '@nestjs/mapped-types';
import { Type } from 'class-transformer';
import {
  IsDate,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
} from 'class-validator';
import { Trim } from '../../common/validation';
import { CreateShipmentDto } from './create-shipment.dto';

/** Every edit carries the version it was made on; a stale version is refused (409). */
export class VersionedDto {
  @IsInt()
  @Min(0)
  version!: number;
}

/**
 * SCAN's edit of the basic data, shipping data and containers. Only sent fields
 * change; null clears an optional field. The type (direction / mode) never changes.
 * Sending containers replaces the whole list.
 */
export class UpdateBasicDto extends PartialType(
  OmitType(CreateShipmentDto, ['direction', 'mode', 'vesselName', 'eta']),
) {
  @IsInt()
  @Min(0)
  version!: number;
}

/** The team's notes on the shipment; empty clears them. */
export class UpdateNotesDto extends VersionedDto {
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(2000)
  notes?: string | null;
}

export class UpdateOperationDto extends VersionedDto {
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  vesselName?: string | null;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  eta?: Date | null;

  /** the line that carries a forwarder's shipment (tracked on it); null: not named */
  @IsOptional()
  @IsInt()
  @Min(1)
  trackingCarrierId?: number | null;

  /** the transport supplier picked by hand; null: back to the rules */
  @IsOptional()
  @IsInt()
  @Min(1)
  transportSupplierId?: number | null;
}

export class ReassignDto extends VersionedDto {
  @IsInt()
  @Min(1)
  operationEmployeeId!: number;
}
