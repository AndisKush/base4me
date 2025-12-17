import { Body, Controller, Post, UseGuards } from '@nestjs/common';
import { DocumentsService } from './documents.service';
import { ApiKeyGuard } from '../auth/api-key/api-key.guard';
import { IsArray, IsString, IsOptional } from 'class-validator';

// DTO de Entrada (Validação)
class ProcessFileDto {
  @IsString()
  fileId: string;

  @IsString()
  googleAccessToken: string;

  @IsString()
  @IsOptional()
  webContentLink?: string;

  @IsArray()
  @IsOptional()
  parents: string[] = [];

  @IsString()
  mimeType: string;
}

@Controller('documents')
@UseGuards(ApiKeyGuard)
export class DocumentsController {
  constructor(private readonly documentsService: DocumentsService) {}

  @Post('process')
  async process(@Body() dto: ProcessFileDto) {
    return await this.documentsService.processDocument({
      fileId: dto.fileId,
      parents: dto.parents,
      mimeType: dto.mimeType,
    });
  }
}