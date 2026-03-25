import { MimeHeaderParser } from './mime-header-parser';

/**
 * Utilitário para extração de corpo de texto do email
 */
export class MimeBodyExtractor {
  /**
   * Extrai o corpo de texto de um email MIME
   */
  static extractBody(mimeContent: string): string {
    // Verifica se é multipart
    if (MimeHeaderParser.isMultipart(mimeContent)) {
      return this.extractBodyFromMultipart(mimeContent);
    }
    
    // Email simples - extrai conteúdo após headers
    return this.extractBodyFromSimple(mimeContent);
  }

  /**
   * Extrai corpo de email simples (não multipart)
   */
  private static extractBodyFromSimple(mimeContent: string): string {
    const lines = mimeContent.split('\n');
    let inBody = false;
    let bodyLines: string[] = [];

    for (const line of lines) {
      // Linha vazia marca fim dos headers
      if (!inBody && line.trim() === '') {
        inBody = true;
        continue;
      }

      if (inBody) {
        bodyLines.push(line);
      }
    }

    return bodyLines.join('\n').trim();
  }

  /**
   * Extrai corpo de email multipart
   */
  private static extractBodyFromMultipart(mimeContent: string): string {
    const boundary = MimeHeaderParser.getBoundary(mimeContent);
    if (!boundary) {
      return '';
    }

    const parts = this.splitMultipart(mimeContent, boundary);
    let body = '';

    for (const part of parts) {
      const headers = MimeHeaderParser.parseHeaders(part);
      const contentType = (headers['content-type'] || '').toLowerCase();
      
      // Prefere texto plano
      if (contentType.includes('text/plain')) {
        body = this.extractBodyFromSimple(part);
        if (body) {
          break;
        }
      }
      
      // Fallback para texto HTML
      if (contentType.includes('text/html') && !body) {
        body = this.extractBodyFromSimple(part);
      }
    }

    return body;
  }

  /**
   * Divide conteúdo multipart em partes
   */
  private static splitMultipart(mimeContent: string, boundary: string): string[] {
    const boundaryMarker = `--${boundary}`;
    const endBoundary = `${boundaryMarker}--`;
    
    const lines = mimeContent.split('\n');
    const parts: string[] = [];
    let currentPart: string[] = [];
    let inPart = false;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      
      // Início de uma parte
      if (line.trim() === boundaryMarker) {
        if (inPart && currentPart.length > 0) {
          parts.push(currentPart.join('\n'));
          currentPart = [];
        }
        inPart = true;
        continue;
      }
      
      // Fim do multipart
      if (line.trim() === endBoundary) {
        if (inPart && currentPart.length > 0) {
          parts.push(currentPart.join('\n'));
        }
        break;
      }
      
      // Adiciona linha à parte atual
      if (inPart) {
        currentPart.push(line);
      }
    }

    return parts;
  }
}