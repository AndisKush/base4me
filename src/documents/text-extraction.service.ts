import { Injectable, Logger } from '@nestjs/common';
import * as pdf from 'pdf-parse';
import * as mammoth from 'mammoth';
import * as XLSX from 'xlsx';

@Injectable()
export class TextExtractionService {
  private readonly logger = new Logger(TextExtractionService.name);

  async extract(buffer: Buffer, mimeType: string): Promise<string | null> {
    try {
      // Normaliza o mimeType para minúsculo para evitar erros
      const type = mimeType.toLowerCase();

      // 1. PDF
      if (type === 'application/pdf') {
        return await this.extractPdf(buffer);
      }

      // 2. Word (DOCX)
      // Nota: Para arquivos .doc antigos, seria necessário outra lib, mas .docx é o padrão há 15 anos
      if (type === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') {
        return await this.extractDocx(buffer);
      }

      // 3. Excel (XLSX, XLS, CSV)
      if (
        type.includes('spreadsheetml.sheet') || 
        type.includes('excel') || 
        type === 'text/csv'
      ) {
        return this.extractExcel(buffer);
      }

      // 4. Texto Plano / Código
      if (type.startsWith('text/')) {
        return buffer.toString('utf-8');
      }

      this.logger.warn(`Tipo de arquivo não suportado para extração: ${mimeType}`);
      return null;

    } catch (error) {
      this.logger.error(`Erro na extração de texto (${mimeType}): ${error.message}`);
      return null; // Retorna null em vez de quebrar a API, o base64 ainda será entregue
    }
  }

  private async extractPdf(buffer: Buffer): Promise<string> {
    const data = await pdf(buffer);
    return data.text;
  }

  private async extractDocx(buffer: Buffer): Promise<string> {
    const result = await mammoth.extractRawText({ buffer });
    return result.value;
  }

  private extractExcel(buffer: Buffer): string {
    const workbook = XLSX.read(buffer, { type: 'buffer' });
    let fullText = '';
    
    // Itera por todas as abas (sheets) da planilha
    workbook.SheetNames.forEach(sheetName => {
      const sheet = workbook.Sheets[sheetName];
      // Converte a aba para CSV para pegar o texto estruturado
      const text = XLSX.utils.sheet_to_csv(sheet);
      fullText += `--- Sheet: ${sheetName} ---\n${text}\n`;
    });
    
    return fullText;
  }
}