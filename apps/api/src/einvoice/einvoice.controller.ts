import { seesSpecial } from '../shipments/special-case';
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
  IsBoolean,
  IsIn,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
  ValidateNested,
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

/** A document signed in the browser by the signing program on the user's computer. */
export class SignedDocumentDto {
  @IsIn(['INVOICE', 'NOTE'])
  kind!: 'INVOICE' | 'NOTE';

  @IsInt()
  @Min(1)
  id!: number;

  @IsString()
  @MaxLength(64)
  hash!: string;

  @IsString()
  @MaxLength(65536)
  signature!: string;
}

export class EinvoiceSubmitDto extends EinvoiceIdsDto {
  /** present: signed in the browser; absent: signed by the server's service, or unsigned (test portal) */
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(400)
  @ValidateNested({ each: true })
  @Type(() => SignedDocumentDto)
  signatures?: SignedDocumentDto[];
}

export class EinvoicePrepareDto extends EinvoiceIdsDto {
  /** a valid invoice changed after it was sent, to resend */
  @IsOptional()
  @IsBoolean()
  resend?: boolean;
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

  @IsOptional()
  @IsArray()
  @ArrayMaxSize(1)
  @ValidateNested({ each: true })
  @Type(() => SignedDocumentDto)
  signatures?: SignedDocumentDto[];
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
  overview(@CurrentUser() actor: AuthUser) {
    return this.einvoice.overview(!seesSpecial(actor));
  }

  /** The documents to sign, for the signing program on the user's computer. */
  @Post('prepare')
  prepare(@Body() dto: EinvoicePrepareDto) {
    return this.einvoice.prepare(
      dto.invoiceIds ?? [],
      dto.noteIds ?? [],
      dto.resend ?? false,
    );
  }

  @Post('submit')
  submit(@CurrentUser() actor: AuthUser, @Body() dto: EinvoiceSubmitDto) {
    return this.einvoice.submit(
      actor,
      dto.invoiceIds ?? [],
      dto.noteIds ?? [],
      dto.signatures,
    );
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
    return this.einvoice.resend(actor, id, dto.reason, dto.signatures);
  }

  /** A sending to the portal as it went: the request's body and the portal's answer. */
  @Get('exchanges/:id')
  exchange(@Param('id') id: string) {
    return this.einvoice.exchange(id);
  }

  @Post('refresh')
  refresh(@Body() dto: EinvoiceRefreshDto) {
    return this.einvoice.refresh(dto.invoiceIds, dto.noteIds);
  }
}
