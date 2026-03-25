import { Email } from '../models/Email';
import { EmailParserService } from './EmailParserService';
import { PdfValidatorService } from './PdfValidatorService';
import { AttachmentSaveService } from './AttachmentSaveService';
import { IAttachmentStorageStrategy } from '../interfaces/IAttachmentStorageStrategy';
import { AttachmentSaveException } from '../exceptions/AttachmentSaveException';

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
 * - Validar tamanho e encoding do arquivo
 * - Parsear email MIME
 * - Validar attachments PDF
 * - Retornar resultado estruturado
 */
export class EmailProcessorService {
  /**
   * Processa um arquivo MIME completo com salvamento de attachments
   * 
   * Esta versão inclui a etapa de salvamento após validação de PDFs.
   * Propaga exceções de falha de salvamento para interromper a pipeline.
   * 
   * @param mimeContent - Conteúdo do arquivo MIME
   * @param storageStrategy - Estratégia de salvamento a usar (opcional)
   * @returns Resultado estruturado do processamento
   */
  static async processEmailWithSave(
    mimeContent: string,
    storageStrategy?: IAttachmentStorageStrategy
  ): Promise<EmailProcessingResult> {
    const startTime = Date.now();

    try {
      // 1. Parsear email com validações (tamanho, encoding)
      const email = EmailParserService.parseWithValidation(mimeContent);

      // 2. Validar PDFs encontrados
      await this.validatePdfAttachments(email);

      // 3. Salvar attachments válidos (se strategy fornecida)
      if (storageStrategy) {
        await this.saveValidAttachments(email, storageStrategy);
      }

      // 4. Calcular tempo de processamento
      const processingTime = Date.now() - startTime;

      // 5. Retornar resultado de sucesso
      return {
        success: true,
        email,
        processingTime
      };
    } catch (error) {
      // Tratamento específico para exceções de salvamento
      if (error instanceof AttachmentSaveException) {
        return {
          success: false,
          error: `Erro XPTO ocorrido, DEVEMOS lidar com exceção: Falha ao salvar attachment "${error.filename}": ${error.details}`,
          details: error.stack,
          processingTime: Date.now() - startTime
        };
      }

      // Tratamento de exceções conforme spec (outros tipos)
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
   * Salva attachments PDF válidos usando a estratégia configurada
   * 
   * IMPORTANTE: Este método propaga exceções de falha de salvamento
   * para interromper a pipeline conforme especificação.
   * 
   * @param email - Email com attachments a salvar
   * @param storageStrategy - Estratégia de salvamento
   * @throws AttachmentSaveException - Em caso de falha de salvamento
   */
  private static async saveValidAttachments(
    email: Email, 
    storageStrategy: IAttachmentStorageStrategy
  ): Promise<void> {
    const saveService = new AttachmentSaveService(storageStrategy);
    
    // Filtra apenas attachments PDF válidos
    const validPdfAttachments = email.attachments.filter(attachment => {
      const isPdf = attachment.mimeType === 'application/pdf' || 
                    attachment.filename.toLowerCase().endsWith('.pdf');
      return isPdf && attachment.isValidPdf === true;
    });

    // Se não há attachments válidos para salvar, não faz nada
    if (validPdfAttachments.length === 0) {
      return;
    }

    // Tenta salvar todos os attachments válidos
    // PROPAGAÇÃO DE EXCEÇÕES: Se falhar, a exceção será propagada
    // automaticamente pelo AttachmentSaveService, interrompendo a pipeline
    await saveService.saveAttachments(validPdfAttachments, true);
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
        } catch (error) {
          // Em caso de erro na validação, marca como inválido
          attachment.isValidPdf = false;
          if (attachment.validationDetails) {
            attachment.validationDetails.hasPdfSignature = false;
            attachment.validationDetails.messages.push(
              `Erro na validação: ${error instanceof Error ? error.message : String(error)}`
            );
          }
        }
      }
    }
  }

  /**
   * Processa um arquivo MIME completo (versão original, sem salvamento)
   * 
   * @param mimeContent - Conteúdo do arquivo MIME
   * @returns Resultado estruturado do processamento
   */
  static async processEmail(mimeContent: string): Promise<EmailProcessingResult> {
    // Chama a versão com salvamento sem storage strategy
    return this.processEmailWithSave(mimeContent);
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
