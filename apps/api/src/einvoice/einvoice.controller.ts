import {
  Body,
  Controller,
  Get,
  Param,
  ParseIntPipe,
  Post,
} from '@nestjs/common';
import { Type } from 'class-transformer';
import {
  ArrayMaxSize,
  IsArray,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Trim } from '../common/validation';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { EinvoiceService } from './einvoice.service';

export class EinvoiceIdsDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Type(() => Number)
  invoiceIds?: number[];

  /** the credit and debit notes (the adjustments' ids) */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(200)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Type(() => Number)
  noteIds?: number[];
}

export class EinvoiceCancelDto {
  @IsIn(['INVOICE', 'NOTE'])
  kind!: 'INVOICE' | 'NOTE';

  @IsInt()
  @Min(1)
  id!: number;

  @Trim()
  @IsString()
  @MinLength(3, { message: 'اكتب سبب الإلغاء' })
  @MaxLength(300)
  reason!: string;
}

export class EinvoiceResendDto {
  @Trim()
  @IsString()
  @MinLength(3, { message: 'اكتب سبب الإلغاء' })
  @MaxLength(300)
  reason!: string;
}

export class EinvoiceRefreshDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @IsInt({ each: true })
  @Type(() => Number)
  invoiceIds?: number[];

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @IsInt({ each: true })
  @Type(() => Number)
  noteIds?: number[];
}

/** The e-invoice: the approved invoices on the tax portal. */
@Controller('finance/einvoice')
@RequirePermissions('finance.einvoice.submit')
export class EinvoiceController {
  constructor(private readonly einvoice: EinvoiceService) {}

  @Get()
  overview() {
    return this.einvoice.overview();
  }

  @Post('submit')
  submit(@CurrentUser() actor: AuthUser, @Body() dto: EinvoiceIdsDto) {
    return this.einvoice.submit(actor, dto.invoiceIds ?? [], dto.noteIds ?? []);
  }

  @Post('cancel')
  cancel(@CurrentUser() actor: AuthUser, @Body() dto: EinvoiceCancelDto) {
    return this.einvoice.cancel(actor, dto.kind, dto.id, dto.reason);
  }

  /** A valid invoice changed after it was sent: cancelled on the portal and sent again. */
  @Post('invoices/:id/resend')
  resend(
    @CurrentUser() actor: AuthUser,
    @Param('id', ParseIntPipe) id: number,
    @Body() dto: EinvoiceResendDto,
  ) {
    return this.einvoice.resend(actor, id, dto.reason);
  }

  @Post('refresh')
  refresh(@Body() dto: EinvoiceRefreshDto) {
    return this.einvoice.refresh(dto.invoiceIds, dto.noteIds);
  }
}
