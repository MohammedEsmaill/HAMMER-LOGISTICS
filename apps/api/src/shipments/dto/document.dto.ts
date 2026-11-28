import { DocumentSection } from '@prisma/client';
import { Type } from 'class-transformer';
import {
  IsBoolean,
  IsEnum,
  IsInt,
  IsOptional,
  IsString,
  MaxLength,
  Min,
  MinLength,
} from 'class-validator';
import { Direction } from '@prisma/client';
import { Trim } from '../../common/validation';

export class UploadDocumentDto {
  /** The fixed type (its section comes with it); without one, «أخرى» with a name. */
  @IsOptional()
  @Type(() => Number)
  @IsInt()
  @Min(1)
  typeId?: number;

  /** «أخرى»: the document's name as the uploader types it. */
  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  /** توكيلات ملاحية / جمارك / نقل / الصور الضوئية («أخرى») */
  @IsOptional()
  @IsEnum(DocumentSection, { message: 'اختار الخانة' })
  section?: DocumentSection;
}

export class DocumentTypeDto {
  @IsEnum(DocumentSection, { message: 'اختار الخانة' })
  section!: DocumentSection;

  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name!: string;

  @IsOptional()
  @IsBoolean()
  required?: boolean;

  /** null: import and export alike */
  @IsOptional()
  @IsEnum(Direction)
  direction?: Direction | null;
}

export class UpdateDocumentTypeDto {
  @IsOptional()
  @Trim()
  @IsString()
  @MinLength(2)
  @MaxLength(120)
  name?: string;

  @IsOptional()
  @IsBoolean()
  required?: boolean;

  @IsOptional()
  @IsEnum(Direction)
  direction?: Direction | null;

  @IsOptional()
  @IsBoolean()
  isActive?: boolean;
}

export class MoveDocumentDto {
  @IsEnum(DocumentSection, { message: 'اختار الخانة' })
  section!: DocumentSection;
}
