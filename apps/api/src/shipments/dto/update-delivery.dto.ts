import { Type } from 'class-transformer';
import {
  IsArray,
  IsBoolean,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  ValidateNested,
} from 'class-validator';
import { ContainerDto, Reference, Weight } from './create-shipment.dto';

/**
 * An export's data completed before its delivery to the port or airport: its packages,
 * and its containers (sea) or weight and MAWB (air). The operation team writes it from
 * the stage's window; sending containers replaces the whole list.
 */
export class UpdateDeliveryDto {
  @IsInt()
  @Min(0)
  version!: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  packagesCount?: number;

  @IsOptional()
  @Weight()
  totalWeight?: number;

  @IsOptional()
  @Reference()
  @IsString()
  @MaxLength(40)
  mblNumber?: string;

  @IsOptional()
  @IsArray()
  @ValidateNested({ each: true })
  @Type(() => ContainerDto)
  containers?: ContainerDto[];

  @IsOptional()
  @IsBoolean()
  confirmContainers?: boolean;
}
