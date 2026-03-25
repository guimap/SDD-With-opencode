import { Email } from '../models/Email';
import { EmailParserService } from './EmailParserService';
import { PdfValidatorService } from './PdfValidatorService';
import { ConfigService } from './ConfigService';
import { AttachmentStorageService } from './AttachmentStorageService';

/**
 * Resultado do processamento de email
 */
export interface EmailProcessingResult {
  /** Indica se processamento foi bem sucedido */
  success: boolean;
  /** Email processado (quando success=true) */
  email?: Email;
  /** Mensagem de erro (quando success=false) */
  error?: string;
  /** Detalhes adicionais do erro (quando success=false) */
  details?: string;
  /** Tempo de processamento em ms */
  processingTime?: number;
}

/**
 * Serviço de alto nível para processar emails MIME
 * 
 * Orquestra EmailParserService e PdfValidatorService para:
 * - Validar configuração de storage no início
 * - Validar tamanho e encoding do arquivo
 * - Parsear email MIME
 * - Validar attachments PDF
 * - Salvar attachments válidos
 * - Retornar resultado estruturado
 */
export class EmailProcessorService {
  /**
   * Processa um arquivo MIME completo
   * 
   * @param mimeContent - Conteúdo do arquivo MIME
   * @returns Resultado estruturado do processamento
   */
  static async processEmail(mimeContent: string): Promise<EmailProcessingResult> {
    const startTime = Date.now();

    try {
      // 0. Validar configuração de storage antes de processar
      ConfigService.validateEarlyStorageConfig();

      // 1. Parsear email com validações (tamanho, encoding)
      const email = EmailParserService.parseWithValidation(mimeContent);

      // 2. Validar PDFs encontrados
      await this.validatePdfAttachments(email);

      // 3. Simular salvamento de attachments (usando ConfigService para estratégia)
      await this.saveValidAttachments(email);

      // 4. Calcular tempo de processamento
      const processingTime = Date.now() - startTime;

      // 5. Retornar resultado de sucesso
      return {
        success: true,
        email,
        processingTime
      };
    } catch (error) {
      // Tratamento de exceções conforme spec
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      // Se já possui o padrão da spec, mantém
      const finalError = errorMessage.includes('Erro XPTO ocorrido, DEVEMOS lidar com exceção')
        ? errorMessage
        : `Erro XPTO ocorrido, DEVEMOS lidar com exceção: ${errorMessage}`;

      return {
        success: false,
        error: finalError,
        details: error instanceof Error ? error.stack : undefined,
        processingTime: Date.now() - startTime
      };
    }
  }

  /**
   * Salva attachments válidos usando a estratégia configurada
   * 
   * @param email - Email com attachments a salvar
   */
  private static async saveValidAttachments(email: Email): Promise<void> {
    // Obtém configuração de storage
    const config = ConfigService.validateStorageConfig();
    const storageService = new AttachmentStorageService(config);

    for (const attachment of email.attachments) {
      // Só salva attachments PDF válidos
      if (attachment.isValidPdf && attachment.mimeType === 'application/pdf') {
        try {
          const saveResult = await storageService.saveAttachment(
            attachment.filename,
            attachment.content,
            attachment.size
          );

          if (saveResult.success) {
            attachment.saved = true;
            attachment.savedPath = saveResult.filePath;
            attachment.saveResult = saveResult;
          } else {
            // Falha de salvamento deve interromper pipeline
            throw new Error(`Falha ao salvar attachment: ${saveResult.error}`);
          }
        } catch (error) {
          // Propaga erro de salvamento
          const errorMessage = error instanceof Error ? error.message : String(error);
          throw new Error(`Erro ao salvar attachment ${attachment.filename}: ${errorMessage}`);
        }
      }
    }
  }

  /**
   * Valida attachments PDF usando PdfValidatorService
   * 
   * @param email - Email com attachments a validar
   */
  private static async validatePdfAttachments(email: Email): Promise<void> {
    const validator = new PdfValidatorService();

    for (const attachment of email.attachments) {
      // Se é PDF, valida com serviço dedicado
      if (attachment.mimeType === 'application/pdf' || 
          attachment.filename.toLowerCase().endsWith('.pdf')) {
        try {
          // Valida usando instância do validador
          // O método validate() já atualiza attachment.isValidPdf e attachment.validationDetails
          validator.validate(attachment);
          
          // Se PDF é inválido, interrompe processamento
          if (!attachment.isValidPdf) {
            throw new Error(`PDF inválido: ${attachment.filename}`);
          }
        } catch (error) {
          // Em caso de erro na validação, marca como inválido e propaga
          attachment.isValidPdf = false;
          if (attachment.validationDetails) {
            attachment.validationDetails.hasPdfSignature = false;
            attachment.validationDetails.messages.push(
              `Erro na validação: ${error instanceof Error ? error.message : String(error)}`
            );
          }
          // Propaga erro para interromper pipeline
          throw error;
        }
      }
    }
  }

  /**
   * Processa email de forma síncrona (sem validação assíncrona de PDF)
   * 
   * Útil para testes rápidos ou quando validação assíncrona não é necessária.
   * 
   * @param mimeContent - Conteúdo do arquivo MIME
   * @returns Resultado estruturado do processamento
   */
  static processEmailSync(mimeContent: string): EmailProcessingResult {
    const startTime = Date.now();

    try {
      // Validar configuração de storage
      ConfigService.validateEarlyStorageConfig();
      
      // Parsear email com validações (tamanho, encoding)
      const email = EmailParserService.parseWithValidation(mimeContent);

      // Calcular tempo de processamento
      const processingTime = Date.now() - startTime;

      // Retornar resultado de sucesso
      return {
        success: true,
        email,
        processingTime
      };
    } catch (error) {
      // Tratamento de exceções conforme spec
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      // Se já possui o padrão da spec, mantém
      const finalError = errorMessage.includes('Erro XPTO ocorrido, DEVEMOS lidar com exceção')
        ? errorMessage
        : `Erro XPTO ocorrido, DEVEMOS lidar com exceção: ${errorMessage}`;

      return {
        success: false,
        error: finalError,
        details: error instanceof Error ? error.stack : undefined,
        processingTime: Date.now() - startTime
      };
    }
  }

  /**
   * Processa arquivo MIME de um caminho fornecido
   * 
   * @param filePath - Caminho do arquivo MIME
   * @returns Resultado estruturado do processamento
   */
  static async processEmailFromFile(filePath: string): Promise<EmailProcessingResult> {
    try {
      const fs = await import('fs/promises');
      const mimeContent = await fs.readFile(filePath, 'utf-8');
      return await this.processEmail(mimeContent);
    } catch (error) {
      // Tratamento de erros de leitura de arquivo
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      // Verifica se é erro de arquivo não encontrado
      if (errorMessage.includes('ENOENT') || errorMessage.includes('no such file')) {
        return {
          success: false,
          error: 'Arquivo não encontrado',
          details: `O arquivo "${filePath}" não existe ou não pode ser acessado.`
        };
      }

      return {
        success: false,
        error: `Erro XPTO ocorrido, DEVEMOS lidar com exceção: ${errorMessage}`,
        details: error instanceof Error ? error.stack : undefined
      };
    }
  }
}