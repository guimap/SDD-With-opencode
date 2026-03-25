import { MimeHeaderParser } from './mime-header-parser';

/**
 * Interface para uma parte multipart
 */
export interface MultipartPart {
  headers: Record<string, string>;
  content: string;
  isAttachment: boolean;
  filename?: string;
  contentType?: string;
}

/**
 * Utilitário para detecção de attachments multipart
 */
export class MultipartDetector {
  /**
   * Detecta partes multipart em um email
   */
  static detectParts(mimeContent: string): MultipartPart[] {
    if (!MimeHeaderParser.isMultipart(mimeContent)) {
      return [];
    }

    const boundary = MimeHeaderParser.getBoundary(mimeContent);
    if (!boundary) {
      return [];
    }

    return this.extractParts(mimeContent, boundary);
  }

  /**
   * Extrai partes do conteúdo multipart
   */
  private static extractParts(mimeContent: string, boundary: string): MultipartPart[] {
    const boundaryMarker = `--${boundary}`;
    const endBoundary = `${boundaryMarker}--`;
    
    const lines = mimeContent.split('\n');
    const parts: MultipartPart[] = [];
    let currentPart: string[] = [];
    let inPart = false;
    let partHeaders: Record<string, string> = {};

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      // Início de uma parte
      if (line.trim() === boundaryMarker) {
        if (inPart && currentPart.length > 0) {
          const part = this.createPart(partHeaders, currentPart);
          parts.push(part);
          currentPart = [];
          partHeaders = {};
        }
        inPart = true;
        continue;
      }
      
      // Fim do multipart
      if (line.trim() === endBoundary) {
        if (inPart && currentPart.length > 0) {
          const part = this.createPart(partHeaders, currentPart);
          parts.push(part);
        }
        break;
      }
      
      // Processa linha
      if (inPart) {
        // Linha vazia marca fim dos headers da parte
        if (line.trim() === '' && Object.keys(partHeaders).length === 0) {
          // Primeira linha vazia após headers da parte
          partHeaders = MimeHeaderParser.parseHeaders(currentPart.join('\n'));
          currentPart = [];
        } else {
          currentPart.push(line);
        }
      }
    }

    return parts;
  }

  /**
   * Cria objeto MultipartPart a partir de headers e conteúdo
   */
  private static createPart(headers: Record<string, string>, contentLines: string[]): MultipartPart {
    const contentType = (headers['content-type'] || '').toLowerCase();
    const contentDisposition = (headers['content-disposition'] || '').toLowerCase();
    
    // Extrai filename
    let filename: string | undefined;
    const filenameMatch = contentDisposition.match(/filename="?([^";]+)"?/i) || 
                         contentType.match(/name="?([^";]+)"?/i);
    if (filenameMatch) {
      filename = filenameMatch[1].trim();
    }

    // Determina se é attachment
    const isAttachment = contentDisposition.includes('attachment') || 
                        (contentDisposition.includes('inline') && !!filename) ||
                        (!contentType.includes('text/') && !contentType.includes('multipart/'));

    return {
      headers,
      content: contentLines.join('\n').trim(),
      isAttachment,
      filename,
      contentType
    };
  }

  /**
   * Filtra apenas attachments
   */
  static filterAttachments(parts: MultipartPart[]): MultipartPart[] {
    return parts.filter(part => part.isAttachment);
  }

  /**
   * Filtra apenas partes de texto
   */
  static filterTextParts(parts: MultipartPart[]): MultipartPart[] {
    return parts.filter(part => !part.isAttachment);
  }

  /**
   * Detecta se uma parte é PDF
   */
  static isPdfPart(part: MultipartPart): boolean {
    const contentType = part.contentType || '';
    const filename = part.filename || '';
    
    // Verifica por content-type
    if (contentType.includes('application/pdf')) {
      return true;
    }
    
    // Verifica por extensão de arquivo
    if (filename.toLowerCase().endsWith('.pdf')) {
      return true;
    }
    
    // Verifica assinatura PDF no conteúdo
    if (part.content.startsWith('%PDF-')) {
      return true;
    }
    
    return false;
  }
}