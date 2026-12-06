import { Controller, Get, Query } from '@nestjs/common';
import { Transform } from 'class-transformer';
import { IsOptional, IsString } from 'class-validator';
import type { AuthUser } from '../auth/auth-user';
import { CurrentUser } from '../auth/decorators/current-user.decorator';
import { SearchService } from './search.service';

export class SearchQueryDto {
  @IsOptional()
  @IsString()
  // a long paste is cut, not refused
  @Transform(({ value }: { value: unknown }) =>
    typeof value === 'string' ? value.slice(0, 60) : value,
  )
  q: string = '';
}

/** The quick search: any signed-in user, within what they may see. */
@Controller('search')
export class SearchController {
  constructor(private readonly search: SearchService) {}

  @Get()
  find(@CurrentUser() actor: AuthUser, @Query() dto: SearchQueryDto) {
    return this.search.search(actor, dto.q);
  }
}
