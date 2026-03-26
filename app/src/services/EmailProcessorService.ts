import { Email } from '../models/Email';
import { EmailParserService } from './EmailParserService';
import { PdfValidatorService } from './PdfValidatorService';
import { AttachmentSavePipeline, AttachmentSaveResult } from '../pipelines/AttachmentSavePipeline';

/**
 * Resultado do processamento de email
 */
export interface EmailProcessingResult {
  /** Indica se processamento foi bem sucedido */
  success: boolean;
  /** Email processado (quando success=true) */
  email?: Email;
  /** Resultado do salvamento de attachments */
  attachmentSaveResult?: AttachmentSaveResult;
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
 * Orquestra EmailParserService, PdfValidatorService e AttachmentSavePipeline para:
 * - Validar tamanho e encoding do arquivo
 * - Parsear email MIME  
 * - Validar attachments PDF
 * - Salvar attachments PDF válidos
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
   * @param maxSizeMB - Limite de tamanho opcional em MB (usa configuração se não especificado)
   * @returns Resultado estruturado do processamento
   */
  static async processEmail(mimeContent: string, maxSizeMB?: number): Promise<EmailProcessingResult> {
    const startTime = Date.now();

    try {
      // 0. Validar configuração de storage no início (conforme spec)
      AttachmentStorageFactory.validateStorageConfiguration();

      // 1. Parsear email com validações (tamanho, encoding)
      const email = EmailParserService.parseWithValidation(mimeContent);

      // 2. Validar PDFs encontrados usando o mesmo limite de tamanho
      await this.validatePdfAttachments(email, maxSizeMB);

      // 3. Salvar attachments PDF válidos
      const attachmentSaveResult = await this.saveValidAttachments(email);
      
      // Se salvamento falhou, interromper pipeline conforme spec
      if (!attachmentSaveResult.success) {
        return {
          success: false,
          error: attachmentSaveResult.error,
          details: attachmentSaveResult.details,
          processingTime: Date.now() - startTime
        };
      }

      // 4. Calcular tempo de processamento
      const processingTime = Date.now() - startTime;

      // 5. Retornar resultado de sucesso
      return {
        success: true,
        email,
        attachmentSaveResult,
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
   * Salva attachments válidos usando o pipeline de salvamento
   * 
   * @param email - Email com attachments validados
   * @returns Array com resultados do salvamento
   */
  private static async saveValidAttachments(email: Email): Promise<AttachmentSaveResult[]> {
    // Cria estratégia de storage configurada
    const storageStrategy = AttachmentStorageFactory.createStrategy();
    
    // Cria pipeline de salvamento
    const savePipeline = new AttachmentSavePipeline(storageStrategy);
    
    // Executa pipeline (lança exceção se falhar)
    return await savePipeline.execute(email.attachments);
  }
  
  /**
   * Valida attachments PDF usando PdfValidatorService
   * Task 3.2: Garante que apenas PDFs válidos sejam enviados para salvamento;
   * inválidos devem lançar exceção e interromper o processamento.
   * 
   * @param email - Email com attachments a validar
   * @param maxSizeMB - Limite de tamanho opcional em MB
   */
  private static async validatePdfAttachments(email: Email, maxSizeMB?: number): Promise<void> {
    const validator = new PdfValidatorService(maxSizeMB);

    for (const attachment of email.attachments) {
      // Se é PDF, valida com serviço dedicado
      if (attachment.mimeType === 'application/pdf' || 
          attachment.filename.toLowerCase().endsWith('.pdf')) {
        try {
          // Valida usando instância do validador
          // O método validate() já atualiza attachment.isValidPdf e attachment.validationDetails
          validator.validate(attachment);
          
          // Task 3.2: Se o PDF é considerado inválido após validação, deve interromper
          if (!attachment.isValidPdf) {
            const validationMessages = attachment.validationDetails?.messages || ['Falha na validação'];
            const detailedMessage = validationMessages.join('; ');
            
            throw new Error(
              `PDF inválido encontrado: ${attachment.filename}. Detalhes: ${detailedMessage}`
            );
          }
        } catch (error) {
          // Se o erro já foi lançado pela validação interna, repropaga
          if (error instanceof Error && error.message.includes('PDF inválido encontrado')) {
            throw error;
          }
          
          // Para outros erros de validação, marca como inválido e lança exceção
          attachment.isValidPdf = false;
          if (attachment.validationDetails) {
            attachment.validationDetails.hasPdfSignature = false;
            attachment.validationDetails.messages.push(
              `Erro na validação: ${error instanceof Error ? error.message : String(error)}`
            );
          }
          
          // Task 3.2: Qualquer erro na validação de PDF deve interromper o processamento
          throw new Error(
            `PDF inválido encontrado: ${attachment.filename}. Erro durante validação: ${
              error instanceof Error ? error.message : String(error)
            }`
          );
        }
      }
    }
  }

  /**
   * Salva attachments PDF válidos usando pipeline de salvamento
   * 
   * @param email - Email com attachments validados
   * @returns Resultado do salvamento
   */
  private static async saveValidAttachments(email: Email): Promise<AttachmentSaveResult> {
    try {
      // Criar pipeline de salvamento com validação early de configuração
      const savePipeline = AttachmentSavePipeline.createWithValidation();
      
      // Processar attachments
      return await savePipeline.processAttachments(email.attachments);
    } catch (error) {
      // Erro na criação/configuração da pipeline
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      return {
        success: false,
        error: errorMessage,
        details: error instanceof Error ? error.stack : undefined
      };
    }
  }

  /**
   * Processa email de forma síncrona (sem validação assíncrona de PDF nem salvamento)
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