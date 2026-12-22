import {
  ContainerType,
  CustomsRegime,
  Direction,
  LoadType,
  ShipmentMode,
} from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsIn,
  IsArray,
  IsBoolean,
  IsDate,
  IsEnum,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
} from 'class-validator';
import { Trim, NotFuture } from '../../common/validation';
import { normaliseContainerNumber } from '../container-number';

/** Bill and booking numbers: trimmed, upper-case, no inner spaces. */
export const Reference = () =>
  Transform(({ value }: { value: unknown }) => {
    if (typeof value !== 'string') return value;
    const v = value.trim().toUpperCase().replace(/\s+/g, '');
    return v === '' ? undefined : v;
  });

export const Weight = () => {
  const number = IsNumber(
    { maxDecimalPlaces: 3, allowNaN: false, allowInfinity: false },
    { message: 'يجب أن يكون الوزن رقماً (3 أرقام عشرية على الأكثر)' },
  );
  const min = Min(0, { message: 'لا يمكن أن يكون الوزن بالسالب' });
  return (target: object, key: string) => {
    number(target, key);
    min(target, key);
  };
};

export class ContainerDto {
  @IsOptional()
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' && value.trim() !== ''
      ? normaliseContainerNumber(value)
      : undefined,
  )
  @IsString()
  containerNo?: string;

  @IsEnum(ContainerType)
  type!: ContainerType;

  /** a sea export's container may come without it (written later) */
  @IsOptional()
  @Weight()
  weight?: number;
}

/** A bill beyond the shipment's MB/L and H/BL: another house bill or a supplier's own. */
export class ExtraBillDto {
  @IsIn(['HBL', 'MBL'])
  kind!: 'HBL' | 'MBL';

  @Reference()
  @IsString()
  @MinLength(1, { message: 'أدخل رقم البوليصة' })
  @MaxLength(40)
  number!: string;
}

export class CreateShipmentDto {
  /** a container on another shipment of the last weeks: the user confirmed it is right */
  @IsOptional()
  @IsBoolean()
  confirmContainers?: boolean;

  @IsEnum(Direction)
  direction!: Direction;

  @IsEnum(ShipmentMode)
  mode!: ShipmentMode;

  // ── basic data ──
  @IsInt()
  @Min(1)
  clientId!: number;

  @IsInt()
  @Min(1)
  factoryId!: number;

  @IsInt()
  @Min(1)
  clearerId!: number;

  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  foreignPartyName!: string;

  @IsInt()
  @Min(1)
  countryId!: number;

  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(200)
  consignee!: string;

  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(500)
  commodity!: string;

  @IsOptional()
  @IsEnum(CustomsRegime)
  customsRegime?: CustomsRegime;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  @NotFuture('تاريخ الإخطار')
  notificationDate?: Date;

  /** required, except for an export: completed before its delivery to the port/airport */
  @IsOptional()
  @IsInt()
  @Min(1)
  packagesCount?: number;

  /** Sent for air and free zone; for sea it is the sum of the containers. */
  @IsOptional()
  @Weight()
  totalWeight?: number;

  // ── shipping ──
  @IsOptional()
  @IsInt()
  @Min(1)
  carrierId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  loadingPortId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  dischargePortId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  freeZoneId?: number;

  @IsOptional()
  @Trim()
  @Matches(/^[0-9]{19}$/, { message: 'يجب أن يكون الرقم التعريفي 19 رقماً' })
  referenceNumber?: string;

  /** نوع التعاقد (CIF, FOB …): from the Nafeza lists */
  @IsOptional()
  @IsInt()
  @Min(1)
  contractTermId?: number;

  @IsOptional()
  @Reference()
  @IsString()
  @MaxLength(40)
  hblNumber?: string;

  @IsOptional()
  @Reference()
  @IsString()
  @MaxLength(40)
  mblNumber?: string;

  @IsOptional()
  @Reference()
  @IsString()
  @MaxLength(40)
  voyageNo?: string;

  @IsOptional()
  @Reference()
  @IsString()
  @MaxLength(40)
  bookingNo?: string;

  @IsOptional()
  @IsEnum(LoadType)
  loadType?: LoadType;

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10, { message: 'الحد الأقصى 10 حاويات' })
  @ValidateNested({ each: true })
  @Type(() => ContainerDto)
  containers?: ContainerDto[];

  /** bills beyond MB/L and H/BL (sea and air; none on a free zone) */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(10, { message: 'الحد الأقصى 10 بوالص إضافية' })
  @ValidateNested({ each: true })
  @Type(() => ExtraBillDto)
  extraBills?: ExtraBillDto[];

  // ── operation (optional at registration) ──
  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(100)
  vesselName?: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  eta?: Date;
}
