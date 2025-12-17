import { Injectable } from '@nestjs/common';
import { GoogleDriveService } from '../google-drive/google-drive.service';
import { TextExtractionService } from './text-extraction.service';

@Injectable()
export class DocumentsService {
  constructor(
    private readonly driveService: GoogleDriveService,
    private readonly extractionService: TextExtractionService 
  ) {}

  async processDocument(data: { fileId: string, parents: string[], mimeType: string, googleAccessToken: string }) {
    
    // 1. Inicia download e resolve nomes das pastas em paralelo
    const [downloadResult, folderNames] = await Promise.all([
      this.driveService.downloadFile(data.fileId, data.mimeType, data.googleAccessToken), 
      this.driveService.resolveFolderNames(data.parents, data.googleAccessToken)
    ]);

    const { buffer, finalMimeType } = downloadResult;

    // 2. Extração de Texto Inteligente (usa o finalMimeType pois GDocs viraram Docx)
    const extractedText = await this.extractionService.extract(buffer, finalMimeType);

    return {
      fileId: data.fileId,
      originalMimeType: data.mimeType,
      processedMimeType: finalMimeType, // Útil para debug
      base64: buffer.toString('base64'),
      folderNames,
      extractedText, // Pode ser null se for uma imagem ou zip
    };
  }
}