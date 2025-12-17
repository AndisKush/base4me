import { Injectable, Logger, Inject, UnauthorizedException } from '@nestjs/common';
import { google, drive_v3 } from 'googleapis';
import { CACHE_MANAGER } from '@nestjs/cache-manager';
import { Cache } from 'cache-manager';

@Injectable()
export class GoogleDriveService {
  private readonly logger = new Logger(GoogleDriveService.name);

  constructor(
    @Inject(CACHE_MANAGER) private cacheManager: Cache,
  ) {}

  // Helper para criar a instância do Drive baseada no token recebido
  private getDriveClient(accessToken: string): drive_v3.Drive {
    const auth = new google.auth.OAuth2();
    auth.setCredentials({ access_token: accessToken });
    return google.drive({ version: 'v3', auth });
  }

  async resolveFolderNames(folderIds: string[], accessToken: string): Promise<string[]> {
    if (!folderIds || folderIds.length === 0) return [];

    // O cache continua funcionando igual, pois ID de pasta -> Nome não muda por usuário
    // Mas para buscar no Google, precisamos do cliente autenticado
    const drive = this.getDriveClient(accessToken);
    const folderNames: string[] = [];

    for (const id of folderIds) {
      const cachedName = await this.cacheManager.get<string>(`folder:${id}`);
      if (cachedName) {
        folderNames.push(cachedName);
        continue;
      }

      try {
        const res = await drive.files.get({ fileId: id, fields: 'name' });
        const name = res.data.name || 'Desconhecido';
        await this.cacheManager.set(`folder:${id}`, name, 86400000); 
        folderNames.push(name);
      } catch (error) {
        this.logger.warn(`Erro ao resolver pasta ${id}: ${error.message}`);
        // Se der 401 ou 403, pode ser token expirado
        if (error.code === 401) throw new UnauthorizedException('Google Access Token expirado ou inválido');
        folderNames.push(`ID_${id}`);
      }
    }
    return folderNames;
  }

  async downloadFile(fileId: string, mimeType: string, accessToken: string): Promise<{ buffer: Buffer, finalMimeType: string }> {
    const drive = this.getDriveClient(accessToken);

    try {
      let response;
      let finalMimeType = mimeType;

      // ... (Mesmo mapa de conversão de antes) ...
      const exportMap = {
        'application/vnd.google-apps.document': { mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' },
        'application/vnd.google-apps.spreadsheet': { mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' },
        'application/vnd.google-apps.presentation': { mime: 'application/pdf' }
      };

      if (exportMap[mimeType]) {
        finalMimeType = exportMap[mimeType].mime;
        response = await drive.files.export({
          fileId,
          mimeType: finalMimeType,
        }, { responseType: 'arraybuffer' });
      } else {
        response = await drive.files.get({
          fileId,
          alt: 'media',
        }, { responseType: 'arraybuffer' });
      }

      return { 
        buffer: Buffer.from(response.data as ArrayBuffer),
        finalMimeType 
      };
    } catch (error) {
      this.logger.error(`Erro no download: ${error.message}`);
      if (error.code === 401) throw new UnauthorizedException('Google Access Token expirado');
      if (error.code === 403) throw new UnauthorizedException('Token sem permissão de leitura para este arquivo');
      throw error;
    }
  }
}