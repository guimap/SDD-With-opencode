import { Email, EmailHeaders, EmailMetadata } from '../models/Email';
import { Attachment } from '../models/Attachment';
import { MimeHeaderParser } from '../utils/mime-header-parser';
import { MimeBodyExtractor } from '../utils/mime-body-extractor';
import { MultipartDetector, MultipartPart } from '../utils/multipart-detector';
import { AttachmentMetadataExtractor } from '../utils/attachment-metadata-extractor';
import { SizeConfigUtil } from '../utils/SizeConfigUtil';

/**
 * Serviço para parsing de emails MIME
 */
export class EmailParserService {
  /**
   * Parseia um email MIME e retorna objeto Email
   */
  static parse(mimeContent: string): Email {
    const startTime = Date.now();
    
    try {
      // Validação básica do conteúdo
      if (!mimeContent || mimeContent.trim().length === 0) {
        throw new Error('Conteúdo MIME vazio ou inválido');
      }
      
      // 1. Parsear headers de email usando MimeHeaderParser
      const headers = this.parseHeaders(mimeContent);
      
      // 2. Extrair corpo de texto usando MimeBodyExtractor
      const body = this.extractBody(mimeContent);
      
      // 3. Detectar attachments usando MultipartDetector
      const attachments = this.extractAttachments(mimeContent);
      
      // 4. Extrair metadados de attachments usando AttachmentMetadataExtractor
      const metadata = this.generateMetadata(mimeContent, attachments, startTime);
      
      return {
        headers,
        body,
        attachments,
        metadata
      };
    } catch (error) {
      // Em caso de erro, lança exceção com mensagem padrão conforme spec
      throw new Error(`Erro XPTO ocorrido, DEVEMOS lidar com exceção: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Parseia headers do email
   */
  private static parseHeaders(mimeContent: string): EmailHeaders {
    const headers = MimeHeaderParser.extractEmailHeaders(mimeContent);
    
    // Valida se possui pelo menos alguma estrutura de email válida
    // Um email válido deve ter pelo menos uma linha com formato "Header: Value" antes de uma linha vazia
    const lines = mimeContent.split('\n');
    let hasValidHeader = false;
    
    for (const line of lines) {
      const trimmedLine = line.trim();
      
      // Primeira linha vazia marca fim dos headers
      if (trimmedLine === '') {
        break;
      }
      
      // Verifica se linha parece um header válido (não começa com espaço e tem :)
      if (!line.startsWith(' ') && !line.startsWith('\t') && line.includes(':')) {
        const colonIndex = line.indexOf(':');
        const headerName = line.substring(0, colonIndex).trim();
        
        // Header name deve ter pelo menos 1 caractere e não conter espaços
        if (headerName.length > 0 && !headerName.includes(' ')) {
          hasValidHeader = true;
        }
      }
    }
    
    // Se não encontrou nenhum header válido, não é um email válido
    if (!hasValidHeader) {
      throw new Error('Conteúdo não possui estrutura de email válida (nenhum header encontrado)');
    }
    
    // Garante que os campos obrigatórios existam
    const { from, to, subject, date, ...otherHeaders } = headers;
    return {
      from: from || '',
      to: to || '',
      subject: subject || '',
      date: date,
      ...otherHeaders
    };
  }

  /**
   * Extrai corpo do email
   */
  private static extractBody(mimeContent: string): string {
    return MimeBodyExtractor.extractBody(mimeContent);
  }

  /**
   * Extrai attachments do email
   */
  private static extractAttachments(mimeContent: string): Attachment[] {
    // Verifica se é multipart
    const isMultipart = MimeHeaderParser.isMultipart(mimeContent);
    
    if (isMultipart) {
      // Valida se possui boundary quando é multipart
      const boundary = MimeHeaderParser.getBoundary(mimeContent);
      if (!boundary) {
        throw new Error('Email multipart não possui boundary definido no Content-Type');
      }
    }
    
    // Detecta partes multipart
    const parts = MultipartDetector.detectParts(mimeContent);
    
    // Filtra apenas attachments
    const attachmentParts = MultipartDetector.filterAttachments(parts);
    
    // Converte para modelo Attachment
    return attachmentParts.map(part => this.convertToAttachment(part));
  }

  /**
   * Converte uma parte multipart para modelo Attachment
   */
  private static convertToAttachment(part: MultipartPart): Attachment {
    // Extrai metadados
    const metadata = AttachmentMetadataExtractor.extractMetadata(part);
    
    // Converte conteúdo para base64
    const content = this.encodeContent(part.content, metadata.encoding);
    
    return {
      filename: metadata.filename,
      mimeType: metadata.mimeType,
      content,
      size: metadata.size,
      isValidPdf: metadata.isPdf && metadata.validationDetails?.hasPdfSignature === true,
      validationDetails: metadata.isPdf ? {
        hasPdfSignature: metadata.validationDetails?.hasPdfSignature || false,
        mimeTypeValidated: metadata.validationDetails?.mimeTypeValidated || false,
        contentValidated: metadata.validationDetails?.contentValidated || false,
        messages: metadata.validationDetails?.messages || []
      } : undefined
    };
  }

  /**
   * Codifica conteúdo conforme encoding
   */
  private static encodeContent(content: string, encoding?: string): string {
    if (encoding === 'base64') {
      // Já está em base64
      return content;
    } else if (encoding === 'quoted-printable') {
      // Converte quoted-printable para base64
      const decoded = this.decodeQuotedPrintable(content);
      return Buffer.from(decoded, 'utf8').toString('base64');
    } else {
      // Encoding padrão - converte para base64
      return Buffer.from(content, 'utf8').toString('base64');
    }
  }

  /**
   * Decodifica conteúdo quoted-printable
   */
  private static decodeQuotedPrintable(content: string): string {
    // Implementação simplificada
    return content.replace(/=([0-9A-F]{2})/gi, (_match, hex) => {
      return String.fromCharCode(parseInt(hex, 16));
    }).replace(/=\r?\n/g, ''); // Remove soft line breaks
  }

  /**
   * Gera metadados do processamento
   */
  private static generateMetadata(mimeContent: string, attachments: Attachment[], startTime: number): EmailMetadata {
    const endTime = Date.now();
    const processingTimeMs = endTime - startTime;
    
    // Calcula tamanho total
    const size = Buffer.byteLength(mimeContent, 'utf8');
    
    // Conta attachments PDF
    const pdfCount = attachments.filter(att => att.isValidPdf).length;
    
    // Extrai estatísticas de attachments
    const parts = MultipartDetector.detectParts(mimeContent);
    const { pdfCount: statsPdfCount, ...otherStatistics } = AttachmentMetadataExtractor.extractStatistics(parts);
    
    return {
      size,
      attachmentCount: attachments.length,
      pdfCount,
      processedAt: new Date(endTime),
      processingTimeMs,
      // Adiciona estatísticas extras (pdfCount já foi extraído acima)
      ...otherStatistics
    };
  }

  /**
   * Valida se o email é muito grande
   */
  static validateSize(mimeContent: string, maxSizeMB?: number): void {
    // Usa valor de parâmetro, ou MAX_ATTACHMENT_SIZE_MB da env, ou default 10MB
    let sizeFromEnv = 10; // default
    if (process.env.MAX_ATTACHMENT_SIZE_MB) {
      const parsed = parseInt(process.env.MAX_ATTACHMENT_SIZE_MB, 10);
      if (!isNaN(parsed) && parsed > 0) {
        sizeFromEnv = parsed;
      }
    }
    const sizeMB = maxSizeMB || sizeFromEnv;
    
    const size = Buffer.byteLength(mimeContent, 'utf8');
    const maxSizeBytes = sizeMB * 1024 * 1024;
    
    if (size > maxSizeBytes) {
      throw new Error(`Arquivo MIME excede limite de ${sizeMB}MB. Tamanho: ${(size / (1024 * 1024)).toFixed(2)}MB`);
    }
  }

  /**
   * Valida encoding do arquivo (tenta ler como UTF-8)
   */
  static validateEncoding(mimeContent: string): void {
    try {
      // Tenta decodificar como UTF-8 - método mais tolerante
      Buffer.from(mimeContent).toString('utf8');
    } catch (error) {
      throw new Error(`Erro de encoding: arquivo não pode ser lido como UTF-8. ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Método completo de parse com validações
   */
  static parseWithValidation(mimeContent: string): Email {
    // Valida tamanho (usando configuração)
    this.validateSize(mimeContent);
    
    // Valida encoding
    this.validateEncoding(mimeContent);
    
    // Parseia email
    return this.parse(mimeContent);
  }

  /**
   * Extrai headers específicos formatados
   */
  static extractFormattedHeaders(mimeContent: string): Record<string, string> {
    const headers = MimeHeaderParser.parseHeaders(mimeContent);
    const formatted: Record<string, string> = {};
    
    // Formata headers básicos
    const basicHeaders = ['from', 'to', 'subject', 'date'];
    for (const key of basicHeaders) {
      if (headers[key]) {
        formatted[key] = headers[key];
      }
    }
    
    // Adiciona outros headers
    for (const [key, value] of Object.entries(headers)) {
      if (!basicHeaders.includes(key)) {
        formatted[key] = value;
      }
    }
    
    return formatted;
  }
}
