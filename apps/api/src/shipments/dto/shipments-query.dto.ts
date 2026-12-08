import { Direction, ShipmentMode, ShipmentStage } from '@prisma/client';
import { Type } from 'class-transformer';
import { IsEnum, IsIn, IsInt, IsOptional, Min } from 'class-validator';
import { ListQueryDto } from '../../common/dto/list-query.dto';

export class ShipmentsQueryDto extends ListQueryDto {
  @IsOptional()
  @IsEnum(Direction)
  direction?: Direction;

  @IsOptional()
  @IsEnum(ShipmentMode)
  mode?: ShipmentMode;

  @IsOptional()
  @IsEnum(ShipmentStage)
  stage?: ShipmentStage;

  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  clientId?: number;

  /** The shipments of one مقدم بيان. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  declarantId?: number;

  /** «المستندات»: a part with no file yet, or all parts with one */
  @IsOptional()
  @IsIn(['missing', 'complete'])
  documents?: 'missing' | 'complete';
}
