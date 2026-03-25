import { Email } from '../models/Email';
import { EmailParserService } from './EmailParserService';
import { PdfValidatorService } from './PdfValidatorService';

/**
 * Serviço orquestrador para processamento completo de emails
 * Integra parsing e validação de PDFs
 */
export class EmailProcessorService {
  private pdfValidator: PdfValidatorService;

  constructor() {
    this.pdfValidator = new PdfValidatorService();
  }

  /**
   * Processa um email MIME completo com validações
   * @param mimeContent Conteúdo MIME raw
   * @returns Email processado com attachments validados
   */
  process(mimeContent: string): Email {
    try {
      // 1. Parseia email usando EmailParserService com validações
      const email = EmailParserService.parseWithValidation(mimeContent);

      // 2. Valida attachments PDF usando PdfValidatorService
      for (const attachment of email.attachments) {
        // Apenas valida se aparenta ser PDF
        if (this.isPotentialPdf(attachment.mimeType, attachment.filename)) {
          this.pdfValidator.validate(attachment);
        }
      }

      return email;
    } catch (error) {
      // Propaga erro com mensagem padrão conforme spec
      if (error instanceof Error && error.message.includes('Erro XPTO ocorrido')) {
        throw error;
      }
      throw new Error(`Erro XPTO ocorrido, DEVEMOS lidar com exceção: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  /**
   * Verifica se um attachment parece ser PDF com base no mime type ou filename
   */
  private isPotentialPdf(mimeType: string, filename: string): boolean {
    const mimeIsPdf = mimeType.toLowerCase().includes('pdf');
    const filenameIsPdf = filename.toLowerCase().endsWith('.pdf');
    return mimeIsPdf || filenameIsPdf;
  }

  /**
   * Processa email e retorna resultado formatado para output
   * @param mimeContent Conteúdo MIME raw
   * @returns Resultado estruturado com sucesso ou erro
   */
  processWithResult(mimeContent: string): ProcessingResult {
    const startTime = Date.now();

    try {
      const email = this.process(mimeContent);
      const processingTime = Date.now() - startTime;

      return {
        success: true,
        email,
        processingTime
      };
    } catch (error) {
      const processingTime = Date.now() - startTime;

      return {
        success: false,
        error: error instanceof Error ? error.message : String(error),
        details: {
          processingTime,
          timestamp: new Date().toISOString()
        }
      };
    }
  }
}

/**
 * Resultado do processamento
 */
export interface ProcessingResult {
  success: boolean;
  email?: Email;
  processingTime?: number;
  error?: string;
  details?: {
    processingTime: number;
    timestamp: string;
  };
}
