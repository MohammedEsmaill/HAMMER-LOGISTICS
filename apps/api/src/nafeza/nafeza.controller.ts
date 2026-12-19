import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  Param,
  ParseIntPipe,
  Patch,
  Post,
  Put,
  Query,
} from '@nestjs/common';
import { CustomsRegime, NafezaList } from '@prisma/client';
import { Transform, Type } from 'class-transformer';
import {
  IsBoolean,
  IsDate,
  IsEnum,
  IsIn,
  IsInt,
  IsNumber,
  IsOptional,
  IsString,
  Matches,
  Max,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import {
  RequireAnyPermission,
  RequirePermissions,
} from '../auth/decorators/permissions.decorator';
import { Trim } from '../common/validation';
import { AcidsService, AcidStatus } from './acids.service';
import { NafezaService } from './nafeza.service';

const listText = (value: unknown): string =>
  typeof value === 'string'
    ? value
    : Array.isArray(value)
      ? value.join(',')
      : typeof value === 'number'
        ? String(value)
        : '';

/** A query list written as "1,2,3". */
const ids = () =>
  Transform(({ value }: { value: unknown }) =>
    listText(value)
      .split(',')
      .map((v) => Number(v))
      .filter((v) => Number.isInteger(v) && v >= 0),
  );
const words = () =>
  Transform(({ value }: { value: unknown }) =>
    listText(value)
      .split(',')
      .map((v) => v.trim())
      .filter(Boolean),
  );
const flag = () =>
  Transform(
    ({ value }: { value: unknown }) =>
      value === true || value === 'true' || value === '1',
  );

class ListItemDto {
  @IsEnum(NafezaList)
  list!: NafezaList;

  @Trim()
  @IsString()
  @MinLength(1, { message: 'اكتب الاسم' })
  @MaxLength(80)
  name!: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;
}

class UpdateListItemDto {
  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(1)
  @MaxLength(80)
  name?: string;

  @IsOptional()
  @IsBoolean()
  isDefault?: boolean;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

class ListQueryDto {
  @IsOptional()
  @IsEnum(NafezaList)
  list?: NafezaList;
}

class AttachmentDto {
  @IsInt()
  @Min(1)
  itemId!: number;

  @IsIn(['MISSING', 'OK', 'PROBLEM'])
  state!: 'MISSING' | 'OK' | 'PROBLEM';

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(300)
  reason?: string;
}

class DocDto {
  @IsInt()
  @Min(1)
  itemId!: number;

  @IsOptional()
  @IsBoolean()
  received?: boolean;

  @IsOptional()
  @IsBoolean()
  uploaded?: boolean;
}

class FlagDto {
  /** capitals: the app upper-cases English letters */
  @IsIn(['MANIFEST', 'FREIGHT'])
  flag!: 'MANIFEST' | 'FREIGHT';

  @IsBoolean()
  on!: boolean;
}

class BankDto {
  @IsBoolean()
  on!: boolean;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(80)
  bankName?: string;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(60)
  ref?: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  date?: Date;
}

class FieldsDto {
  @IsOptional()
  @IsInt()
  contractTermId?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1e11)
  declaredValue?: number | null;

  @IsOptional()
  @IsNumber({ maxDecimalPlaces: 2 })
  @Min(0)
  @Max(1e11)
  acceptedValue?: number | null;

  @IsOptional()
  @IsBoolean()
  agreementApplies?: boolean;

  @IsOptional()
  @IsInt()
  agreementId?: number | null;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(80)
  originCertificate?: string | null;
}

class HoldDto {
  @IsInt()
  @Min(1)
  typeId!: number;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(300)
  note?: string;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  expectedOn?: Date;
}

class FollowUpDto {
  @Trim()
  @IsString()
  @MinLength(2, { message: 'اكتب المتابعة' })
  @MaxLength(1000)
  text!: string;
}

class BoardQueryDto {
  @IsOptional()
  @IsIn(['ATTACHMENTS', 'DO', 'WORKING', 'APPROVED'])
  step?: string;

  @IsOptional() @words() status?: string[];
  @IsOptional() @ids() hold?: number[];
  @IsOptional() @ids() client?: number[];
  @IsOptional() @ids() factory?: number[];
  @IsOptional() @ids() port?: number[];
  @IsOptional() @ids() yard?: number[];
  @IsOptional() @ids() term?: number[];
  @IsOptional() @ids() agreement?: number[];
  @IsOptional() @words() missing?: string[];
  @IsOptional() @ids() updatedBy?: number[];

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  from?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  to?: Date;

  @IsOptional() @flag() late?: boolean;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  search?: string;
}

class AcidDto {
  @Trim()
  @Matches(/^[0-9]{19}$/, { message: 'رقم ACID يجب أن يكون 19 رقماً' })
  acidNo!: string;

  @IsInt()
  @Min(1)
  clientId!: number;

  @IsInt()
  @Min(1)
  factoryId!: number;

  @Trim()
  @IsString()
  @MinLength(2, { message: 'اكتب اسم الشاحن (المورد)' })
  @MaxLength(120)
  shipper!: string;

  @IsOptional()
  @IsInt()
  dischargePortId?: number | null;

  @Type(() => Date)
  @IsDate()
  issuedOn!: Date;

  @IsEnum(CustomsRegime)
  regime!: CustomsRegime;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(300)
  notes?: string | null;
}

class UpdateAcidDto {
  @IsOptional()
  @Trim()
  @Matches(/^[0-9]{19}$/, { message: 'رقم ACID يجب أن يكون 19 رقماً' })
  acidNo?: string;

  @IsOptional()
  @IsInt()
  @Min(1)
  clientId?: number;

  @IsOptional()
  @IsInt()
  @Min(1)
  factoryId?: number;

  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  shipper?: string;

  @IsOptional()
  @IsInt()
  dischargePortId?: number | null;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  issuedOn?: Date;

  @IsOptional()
  @IsEnum(CustomsRegime)
  regime?: CustomsRegime;

  @IsOptional()
  @Trim()
  @IsString()
  @MaxLength(300)
  notes?: string | null;
}

class ExtendDto {
  @IsOptional()
  @Type(() => Date)
  @IsDate()
  on?: Date;
}

class AcidQueryDto {
  @IsOptional() @words() status?: AcidStatus[];
  @IsOptional() @ids() client?: number[];
  @IsOptional() @ids() factory?: number[];
  @IsOptional() @ids() port?: number[];
  @IsOptional() @words() regime?: CustomsRegime[];

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  from?: Date;

  @IsOptional()
  @Type(() => Date)
  @IsDate()
  to?: Date;

  @IsOptional()
  @IsString()
  @MaxLength(80)
  search?: string;
}

/** Who works the Nafeza follow-up: the Nafeza team and the operation (and the managers). */
const WORK = 'shipments.nafeza';
/** Who sees a shipment's Nafeza tab: anyone who sees the shipment. */
const VIEW = ['shipments.view.all', 'shipments.view.own'] as const;

@Controller('nafeza')
export class NafezaController {
  constructor(
    private readonly nafeza: NafezaService,
    private readonly acids: AcidsService,
  ) {}

  // the lists (القوائم الثابتة): read by every login, kept by the lists' keepers
  @Get('lists')
  lists(@Query() q: ListQueryDto) {
    return this.nafeza.lists(q.list);
  }

  @Post('lists')
  @RequireAnyPermission('lookups.add', 'lookups.manage')
  createItem(@CurrentUser() actor: AuthUser, @Body() dto: ListItemDto) {
    return this.nafeza.createItem(actor, dto);
  }

  @Patch('lists/:id')
  @RequirePermissions('lookups.manage')
  updateItem(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateListItemDto,
  ) {
    return this.nafeza.updateItem(actor, id, dto);
  }

  @Delete('lists/:id')
  @RequirePermissions('lookups.manage')
  @HttpCode(HttpStatus.NO_CONTENT)
  removeItem(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.nafeza.removeItem(actor, id);
  }

  // the board
  @Get('board')
  @RequirePermissions(WORK)
  board(@CurrentUser() actor: AuthUser, @Query() q: BoardQueryDto) {
    return this.nafeza.board(actor, q);
  }

  // one shipment
  @Get('shipments/:id')
  @RequireAnyPermission(...VIEW)
  tab(@CurrentUser() actor: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.nafeza.tab(actor, id);
  }

  @Put('shipments/:id/attachments')
  @RequirePermissions(WORK)
  setAttachment(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: AttachmentDto,
  ) {
    return this.nafeza.setAttachment(actor, id, dto);
  }

  @Post('shipments/:id/attachments/all-ok')
  @RequirePermissions(WORK)
  allOk(@CurrentUser() actor: AuthUser, @Param('id', ParseIntPipe) id: number) {
    return this.nafeza.allAttachmentsOk(actor, id);
  }

  @Delete('shipments/:id/attachments/:itemId')
  @RequirePermissions(WORK)
  removeAttachment(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Param('itemId', ParseIntPipe) itemId: number,
  ) {
    return this.nafeza.removeAttachment(actor, id, itemId);
  }

  @Put('shipments/:id/docs')
  @RequirePermissions(WORK)
  setDoc(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: DocDto,
  ) {
    return this.nafeza.setDoc(actor, id, dto);
  }

  @Delete('shipments/:id/docs/:itemId')
  @RequirePermissions(WORK)
  removeDoc(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Param('itemId', ParseIntPipe) itemId: number,
  ) {
    return this.nafeza.removeDoc(actor, id, itemId);
  }

  @Put('shipments/:id/flags')
  @RequirePermissions(WORK)
  setFlag(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: FlagDto,
  ) {
    return this.nafeza.setFlag(
      actor,
      id,
      dto.flag === 'MANIFEST' ? 'manifest' : 'freight',
      dto.on,
    );
  }

  @Put('shipments/:id/bank')
  @RequirePermissions(WORK)
  setBank(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: BankDto,
  ) {
    return this.nafeza.setBank(actor, id, dto);
  }

  @Patch('shipments/:id')
  @RequirePermissions(WORK)
  updateFields(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: FieldsDto,
  ) {
    return this.nafeza.updateFields(actor, id, dto);
  }

  @Post('shipments/:id/holds')
  @RequirePermissions(WORK)
  openHold(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: HoldDto,
  ) {
    return this.nafeza.openHold(actor, id, dto);
  }

  @Post('shipments/:id/holds/:holdId/resolve')
  @RequirePermissions(WORK)
  resolveHold(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Param('holdId', ParseIntPipe) holdId: number,
  ) {
    return this.nafeza.resolveHold(actor, id, holdId);
  }

  @Post('shipments/:id/follow-ups')
  @RequirePermissions(WORK)
  followUp(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: FollowUpDto,
  ) {
    return this.nafeza.addFollowUp(actor, id, dto.text);
  }

  // أرقام ACID
  @Get('acids')
  @RequirePermissions(WORK)
  acidList(@Query() q: AcidQueryDto) {
    return this.acids.list(q);
  }

  @Post('acids')
  @RequirePermissions(WORK)
  acidCreate(@CurrentUser() actor: AuthUser, @Body() dto: AcidDto) {
    return this.acids.create(actor, dto);
  }

  @Patch('acids/:id')
  @RequirePermissions(WORK)
  acidUpdate(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: UpdateAcidDto,
  ) {
    return this.acids.update(actor, id, dto);
  }

  @Post('acids/:id/extend')
  @RequirePermissions(WORK)
  acidExtend(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: ExtendDto,
  ) {
    return this.acids.extend(actor, id, dto.on);
  }

  @Delete('acids/:id')
  @RequirePermissions(WORK)
  @HttpCode(HttpStatus.NO_CONTENT)
  acidRemove(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
  ) {
    return this.acids.remove(actor, id);
  }
}
