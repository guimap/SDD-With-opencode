import { MultipartDetector, MultipartPart } from './multipart-detector';

/**
 * Metadados extraídos de um attachment
 */
export interface AttachmentMetadata {
  filename: string;
  size: number;
  contentType: string;
  mimeType: string;
  charset?: string;
  encoding?: string;
  contentId?: string;
  isPdf: boolean;
  pdfVersion?: string;
  estimatedPageCount?: number;
  validationDetails?: {
    hasPdfSignature: boolean;
    mimeTypeValidated: boolean;
    contentValidated: boolean;
    messages: string[];
  };
}

/**
 * Utilitário para extração de metadados de attachments
 */
export class AttachmentMetadataExtractor {
  /**
   * Extrai metadados de uma parte multipart
   */
  static extractMetadata(part: MultipartPart): AttachmentMetadata {
    const headers = part.headers;
    const content = part.content;
    
    // Extrai filename
    const filename = this.extractFilename(headers, part.filename);
    
    // Extrai content-type e mime-type
    const contentType = headers['content-type'] || 'application/octet-stream';
    const mimeType = this.extractMimeType(contentType);
    const charset = this.extractCharset(contentType);
    
    // Extrai encoding
    const encoding = headers['content-transfer-encoding']?.toLowerCase();
    
    // Extrai content-id
    const contentId = headers['content-id']?.replace(/[<>]/g, '');
    
    // Calcula tamanho
    const size = this.calculateSize(content, encoding);
    
    // Decodifica conteúdo para validação (se necessário)
    const decodedContent = this.decodeContent(content, encoding);
    
    // Verifica se é PDF
    const isPdf = this.isPdf(decodedContent, contentType, filename);
    
    // Extrai metadados específicos de PDF
    let pdfVersion: string | undefined;
    let estimatedPageCount: number | undefined;
    
    if (isPdf) {
      pdfVersion = this.extractPdfVersion(decodedContent);
      estimatedPageCount = this.estimatePdfPageCount(decodedContent);
    }
    
    // Detalhes de validação
    const validationDetails = {
      hasPdfSignature: decodedContent.startsWith('%PDF-'),
      mimeTypeValidated: this.validateMimeType(contentType, filename, decodedContent),
      contentValidated: isPdf && this.validatePdfContent(decodedContent),
      messages: this.generateValidationMessages(decodedContent, contentType, filename)
    };

    return {
      filename,
      size,
      contentType,
      mimeType,
      charset,
      encoding,
      contentId,
      isPdf,
      pdfVersion,
      estimatedPageCount,
      validationDetails
    };
  }

  /**
   * Extrai filename dos headers
   */
  private static extractFilename(headers: Record<string, string>, fallbackFilename?: string): string {
    // Tenta extrair de content-disposition
    const contentDisposition = headers['content-disposition'] || '';
    const filenameMatch = contentDisposition.match(/filename="?([^";]+)"?/i);
    if (filenameMatch) {
      return filenameMatch[1].trim();
    }
    
    // Tenta extrair de content-type
    const contentType = headers['content-type'] || '';
    const nameMatch = contentType.match(/name="?([^";]+)"?/i);
    if (nameMatch) {
      return nameMatch[1].trim();
    }
    
    // Usa fallback ou gera nome padrão
    return fallbackFilename || 'attachment.bin';
  }

  /**
   * Extrai mime-type do content-type
   */
  private static extractMimeType(contentType: string): string {
    const semicolonIndex = contentType.indexOf(';');
    if (semicolonIndex > 0) {
      return contentType.substring(0, semicolonIndex).trim().toLowerCase();
    }
    return contentType.trim().toLowerCase();
  }

  /**
   * Extrait charset do content-type
   */
  private static extractCharset(contentType: string): string | undefined {
    const charsetMatch = contentType.match(/charset="?([^";]+)"?/i);
    return charsetMatch ? charsetMatch[1].trim().toLowerCase() : undefined;
  }

  /**
   * Calcula tamanho considerando encoding
   */
  private static calculateSize(content: string, encoding?: string): number {
    if (encoding === 'base64') {
      // Tamanho aproximado após decode
      return Math.floor(content.length * 0.75);
    } else if (encoding === 'quoted-printable') {
      // Remove caracteres de encoding para estimativa
      const decoded = content.replace(/=[0-9A-F]{2}/gi, '');
      return Buffer.byteLength(decoded, 'utf8');
    }
    
    // Encoding padrão (7bit, 8bit, binary)
    return Buffer.byteLength(content, 'utf8');
  }

  /**
   * Decodifica conteúdo conforme encoding
   */
  private static decodeContent(content: string, encoding?: string): string {
    if (encoding === 'base64') {
      try {
        // Remove quebras de linha e espaços que podem estar no base64
        const cleanedContent = content.replace(/[\r\n\s]/g, '');
        return Buffer.from(cleanedContent, 'base64').toString('utf-8');
      } catch (error) {
        // Se falhar ao decodificar, retorna conteúdo original
        return content;
      }
    } else if (encoding === 'quoted-printable') {
      // Decodifica quoted-printable
      return content.replace(/=([0-9A-F]{2})/gi, (_match, hex) => {
        return String.fromCharCode(parseInt(hex, 16));
      }).replace(/=\r?\n/g, '');
    }
    
    // Encoding padrão - retorna conteúdo original
    return content;
  }

  /**
   * Verifica se é PDF
   */
  private static isPdf(content: string, contentType: string, filename: string): boolean {
    // Verifica content-type
    if (contentType.toLowerCase().includes('application/pdf')) {
      return true;
    }
    
    // Verifica extensão do arquivo
    if (filename.toLowerCase().endsWith('.pdf')) {
      return true;
    }
    
    // Verifica assinatura PDF
    if (content.startsWith('%PDF-')) {
      return true;
    }
    
    return false;
  }

  /**
   * Extrai versão do PDF
   */
  private static extractPdfVersion(content: string): string | undefined {
    const versionMatch = content.match(/^%PDF-(\d+\.\d+)/);
    return versionMatch ? versionMatch[1] : undefined;
  }

  /**
   * Estima número de páginas do PDF
   */
  private static estimatePdfPageCount(content: string): number | undefined {
    if (!content.startsWith('%PDF-')) {
      return undefined;
    }
    
    // Conta ocorrências de "endobj" como proxy para número de páginas
    const endobjCount = (content.match(/endobj/gi) || []).length;
    
    // PDFs simples têm pelo menos 3 objetos por página
    return Math.max(1, Math.floor(endobjCount / 3));
  }

  /**
   * Valida mime-type
   */
  private static validateMimeType(contentType: string, filename: string, content: string): boolean {
    const mimeType = this.extractMimeType(contentType);
    
    // Verifica consistência com extensão
    if (filename.toLowerCase().endsWith('.pdf') && !mimeType.includes('pdf')) {
      return false;
    }
    
    // Verifica consistência com assinatura
    if (content.startsWith('%PDF-') && !mimeType.includes('pdf')) {
      return false;
    }
    
    return true;
  }

  /**
   * Valida conteúdo do PDF
   */
  private static validatePdfContent(content: string): boolean {
    if (!content.startsWith('%PDF-')) {
      return false;
    }
    
    // Verifica EOF marker
    if (!content.includes('%%EOF')) {
      return false;
    }
    
    return true;
  }

  /**
   * Gera mensagens de validação
   */
  private static generateValidationMessages(content: string, contentType: string, filename: string): string[] {
    const messages: string[] = [];
    const mimeType = this.extractMimeType(contentType);
    
    if (content.startsWith('%PDF-')) {
      messages.push('Assinatura PDF encontrada');
      
      const version = this.extractPdfVersion(content);
      if (version) {
        messages.push(`Versão PDF: ${version}`);
      }
    }
    
    if (filename.toLowerCase().endsWith('.pdf') && !mimeType.includes('pdf')) {
      messages.push('Aviso: Extensão .pdf mas mime-type não indica PDF');
    }
    
    if (!filename.toLowerCase().endsWith('.pdf') && mimeType.includes('pdf')) {
      messages.push('Aviso: Mime-type indica PDF mas extensão não é .pdf');
    }
    
    return messages;
  }

  /**
   * Extrai estatísticas de todos os attachments
   */
  static extractStatistics(parts: MultipartPart[]): {
    totalAttachments: number;
    pdfCount: number;
    totalSize: number;
    attachmentsByType: Record<string, number>;
  } {
    const attachments = MultipartDetector.filterAttachments(parts);
    const statistics = {
      totalAttachments: attachments.length,
      pdfCount: 0,
      totalSize: 0,
      attachmentsByType: {} as Record<string, number>
    };

    for (const attachment of attachments) {
      const metadata = this.extractMetadata(attachment);
      
      statistics.totalSize += metadata.size;
      
      if (metadata.isPdf) {
        statistics.pdfCount++;
      }
      
      const mimeType = metadata.mimeType;
      statistics.attachmentsByType[mimeType] = (statistics.attachmentsByType[mimeType] || 0) + 1;
    }

    return statistics;
  }
}