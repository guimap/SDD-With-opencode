import { Attachment, PdfValidationDetails } from '../models/Attachment';
import { SizeConfigUtil } from '../utils/SizeConfigUtil';

/**
 * Serviço para validação básica de PDFs
 * TODO: Evoluir para validação mais robusta (mime type, conteúdo, etc.)
 */
export class PdfValidatorService {
  private readonly maxFileSize: number;

  constructor(maxSizeMB?: number) {
    // Usa valor de parâmetro, ou MAX_ATTACHMENT_SIZE_MB da env, ou default 10MB
    let sizeFromEnv = 10; // default
    if (process.env.MAX_ATTACHMENT_SIZE_MB) {
      const parsed = parseInt(process.env.MAX_ATTACHMENT_SIZE_MB, 10);
      if (!isNaN(parsed) && parsed > 0) {
        sizeFromEnv = parsed;
      }
    }
    const sizeMB = maxSizeMB || sizeFromEnv;
    this.maxFileSize = sizeMB * 1024 * 1024;
  }

  /**
   * Valida se um attachment é um PDF válido
   * @param attachment Attachment a ser validado
   * @returns Detalhes da validação e atualiza o attachment
   */
  validate(attachment: Attachment): PdfValidationDetails {
    try {
      const details: PdfValidationDetails = {
        hasPdfSignature: false,
        mimeTypeValidated: false,
        contentValidated: false,
        messages: []
      };

      // Validação básica da assinatura PDF
      details.hasPdfSignature = this.validatePdfSignature(attachment.content);
      
      if (details.hasPdfSignature) {
        details.messages.push('Assinatura PDF (%PDF-) encontrada');
      } else {
        details.messages.push('Assinatura PDF (%PDF-) não encontrada');
      }

      // Validação básica de mime type
      details.mimeTypeValidated = this.validateMimeType(attachment.mimeType);
      if (details.mimeTypeValidated) {
        details.messages.push(`MIME type válido: ${attachment.mimeType}`);
      } else {
        details.messages.push(`MIME type não reconhecido como PDF: ${attachment.mimeType}`);
      }

      // Validação de tamanho do arquivo
      const sizeValid = this.validateFileSize(attachment.size);
      if (sizeValid) {
        details.messages.push(`Tamanho do arquivo válido: ${this.formatSize(attachment.size)}`);
      } else {
        details.messages.push(this.getSizeErrorMessage(attachment.size));
      }

      // TODO: Implementar validação de conteúdo PDF
      details.contentValidated = false;
      details.messages.push('TODO: Implementar validação de conteúdo PDF');

      // Determina se o PDF é válido com base nas validações disponíveis
      const isValidPdf = details.hasPdfSignature && details.mimeTypeValidated && sizeValid;
      attachment.isValidPdf = isValidPdf;
      attachment.validationDetails = details;

      if (isValidPdf) {
        details.messages.push('PDF considerado válido com base nas validações disponíveis');
      } else {
        details.messages.push('PDF não considerado válido com base nas validações disponíveis');
      }

      return details;
    } catch (error) {
      // Em caso de erro, lança exceção com mensagem padrão conforme spec
      throw new Error(`Erro XPTO ocorrido, DEVEMOS lidar com exceção: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Valida a assinatura básica do PDF (%PDF-)
   * @param content Conteúdo em base64
   * @returns true se a assinatura for encontrada
   */
  private validatePdfSignature(content: string): boolean {
    try {
      // Decodifica base64 para buffer
      const buffer = Buffer.from(content, 'base64');
      
      // Converte os primeiros bytes para string ASCII
      const signature = buffer.slice(0, 8).toString('ascii');
      
      // Verifica se começa com %PDF-
      return signature.startsWith('%PDF-');
    } catch (error) {
      // Se houver erro na decodificação, não é um PDF válido
      return false;
    }
  }

  /**
   * Valida o mime type básico do PDF
   * @param mimeType Tipo MIME do attachment
   * @returns true se o mime type for reconhecido como PDF
   */
  private validateMimeType(mimeType: string): boolean {
    // Lista de mime types comuns para PDF
    const validMimeTypes = [
      'application/pdf',
      'application/x-pdf',
      'application/acrobat',
      'applications/vnd.pdf',
      'text/pdf',
      'text/x-pdf'
    ];
    
    return validMimeTypes.includes(mimeType.toLowerCase());
  }

  /**
   * Valida o tamanho do arquivo
   * @param size Tamanho em bytes
   * @returns true se estiver dentro do limite
   */
  validateFileSize(size: number): boolean {
    return size <= this.maxFileSize;
  }

  /**
   * Obtém mensagem de erro para tamanho excedido
   * @param size Tamanho em bytes
   * @returns Mensagem de erro
   */
  getSizeErrorMessage(size: number): string {
    const sizeMB = (size / (1024 * 1024)).toFixed(2);
    const maxMB = (this.maxFileSize / (1024 * 1024)).toFixed(2);
    return `Tamanho do arquivo (${sizeMB}MB) excede o limite de ${maxMB}MB`;
  }

  /**
   * Formata tamanho em bytes para string legível
   * @param size Tamanho em bytes
   * @returns String formatada (ex: "1.23 MB")
   */
  private formatSize(size: number): string {
    if (size < 1024) {
      return `${size} B`;
    } else if (size < 1024 * 1024) {
      return `${(size / 1024).toFixed(2)} KB`;
    } else {
      return `${(size / (1024 * 1024)).toFixed(2)} MB`;
    }
  }
}