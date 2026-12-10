import { Body, Controller, Get, Post } from '@nestjs/common';
import { Type } from 'class-transformer';
import { ArrayMaxSize, IsArray, IsInt, IsOptional, Min } from 'class-validator';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { RequirePermissions } from '../auth/decorators/permissions.decorator';
import { EinvoiceService } from './einvoice.service';

export class EinvoiceIdsDto {
  @IsArray()
  @ArrayMaxSize(200)
  @IsInt({ each: true })
  @Min(1, { each: true })
  @Type(() => Number)
  invoiceIds!: number[];
}

export class EinvoiceRefreshDto {
  @IsOptional()
  @IsArray()
  @ArrayMaxSize(500)
  @IsInt({ each: true })
  @Type(() => Number)
  invoiceIds?: number[];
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
    return this.einvoice.submit(actor, dto.invoiceIds);
  }

  @Post('refresh')
  refresh(@Body() dto: EinvoiceRefreshDto) {
    return this.einvoice.refresh(dto.invoiceIds);
  }
}
