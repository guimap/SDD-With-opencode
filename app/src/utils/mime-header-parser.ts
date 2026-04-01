/**
 * Utilitário para parse de headers MIME
 */
export class MimeHeaderParser {
  /**
   * Extrai headers de um conteúdo MIME
   */
  static parseHeaders(mimeContent: string): Record<string, string> {
    const headers: Record<string, string> = {};
    const lines = mimeContent.split('\n');
    let currentHeader = '';
    let currentValue = '';

    for (let i = 0; i < lines.length; i++) {
      const rawLine = lines[i];
      const trimmedLine = rawLine.trim();
      
      // Fim dos headers (linha vazia)
      if (trimmedLine === '') {
        break;
      }

      // Header continuado (linha original começa com espaço ou tab)
      // RFC 2822: Headers podem continuar em múltiplas linhas se começarem com whitespace
      if (rawLine.startsWith(' ') || rawLine.startsWith('\t')) {
        if (currentHeader) {
          currentValue += ' ' + trimmedLine;
        }
        continue;
      }

      // Salva header anterior
      if (currentHeader) {
        headers[currentHeader.toLowerCase()] = currentValue;
      }

      // Novo header
      const colonIndex = trimmedLine.indexOf(':');
      if (colonIndex > 0) {
        currentHeader = trimmedLine.substring(0, colonIndex).trim();
        currentValue = trimmedLine.substring(colonIndex + 1).trim();
      } else {
        currentHeader = '';
        currentValue = '';
      }
    }

    // Salva último header
    if (currentHeader) {
      headers[currentHeader.toLowerCase()] = currentValue;
    }

    return headers;
  }

  /**
   * Extrai headers específicos do email
   */
  static extractEmailHeaders(mimeContent: string): {
    from: string;
    to: string;
    subject: string;
    date?: string;
    [key: string]: string | undefined;
  } {
    const headers = this.parseHeaders(mimeContent);
    
    return {
      from: headers['from'] || '',
      to: headers['to'] || '',
      subject: headers['subject'] || '',
      date: headers['date'],
      ...headers
    };
  }

  /**
   * Verifica se o conteúdo é multipart
   */
  static isMultipart(mimeContent: string): boolean {
    const headers = this.parseHeaders(mimeContent);
    const contentType = headers['content-type'] || '';
    return contentType.toLowerCase().includes('multipart/');
  }

  /**
   * Extrai o boundary do conteúdo multipart
   */
  static getBoundary(mimeContent: string): string | null {
    const headers = this.parseHeaders(mimeContent);
    const contentType = headers['content-type'] || '';
    
    const boundaryMatch = contentType.match(/boundary="?([^";]+)"?/i);
    if (boundaryMatch) {
      return boundaryMatch[1].trim();
    }
    
    return null;
  }
}