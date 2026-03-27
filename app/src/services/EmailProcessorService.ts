import { Email } from '../models/Email';
import { EmailParserService } from './EmailParserService';
import { PdfValidatorService } from './PdfValidatorService';
import { AttachmentSavePipeline, AttachmentSaveResult } from '../pipelines/AttachmentSavePipeline';
import { StorageStrategySelector } from './StorageStrategySelector';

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
 */
export class EmailProcessorService {
  /**
   * Processa um arquivo MIME completo com salvamento de attachments
   */
  static async processEmail(mimeContent: string, maxSizeMB?: number): Promise<EmailProcessingResult> {
    const startTime = Date.now();

    try {
      // Validar configuração de storage no início
      StorageStrategySelector.validateStorageConfiguration();
      
      // Parse email com validações
      const email = EmailParserService.parseWithValidation(mimeContent);

      // Validar attachments PDF - interrompe se inválido
      await this.validatePdfAttachments(email, maxSizeMB);

      // Salvar attachments válidos
      const attachmentSaveResult = await this.saveValidAttachments(email);

      return {
        success: true,
        email,
        attachmentSaveResult,
        processingTime: Date.now() - startTime
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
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
   * Processa email de arquivo
   */
  static async processEmailFromFile(filePath: string): Promise<EmailProcessingResult> {
    const fs = require('fs');
    try {
      const mimeContent = fs.readFileSync(filePath, 'utf-8');
      return this.processEmail(mimeContent);
    } catch (error) {
      return {
        success: false,
        error: `Erro ao ler arquivo: ${error instanceof Error ? error.message : String(error)}`,
        processingTime: 0
      };
    }
  }

  /**
   * Salva attachments válidos usando o pipeline de salvamento
   */
  private static async saveValidAttachments(email: Email): Promise<AttachmentSaveResult> {
    const storageStrategy = StorageStrategySelector.createStrategy();
    const savePipeline = new AttachmentSavePipeline(storageStrategy);
    
    const pdfAttachments = email.attachments.filter(a => 
      a.mimeType === 'application/pdf' && a.isValidPdf
    );

    if (pdfAttachments.length === 0) {
      return { success: true, filename: '', savedPath: '', message: 'Nenhum PDF válido para salvar' };
    }

    // Salva primeiro PDF válido e atualiza objeto
    const firstPdf = pdfAttachments[0];
    const saveResult = await savePipeline.save(firstPdf.filename, firstPdf.content);
    
    // Atualiza o attachment com os resultados do salvamento
    firstPdf.saved = saveResult.success;
    if (saveResult.success) {
      firstPdf.savedPath = saveResult.savedPath;
    }
    
    return saveResult;
  }

  /**
   * Valida attachments PDF
   */
  private static async validatePdfAttachments(email: Email, maxSizeMB?: number): Promise<void> {
    const validator = new PdfValidatorService(maxSizeMB);

    for (const attachment of email.attachments) {
      if (attachment.mimeType === 'application/pdf' || 
          attachment.filename.toLowerCase().endsWith('.pdf')) {
        
        validator.validate(attachment);
        
        if (!attachment.isValidPdf) {
          const validationMessages = attachment.validationDetails?.messages || ['Falha na validação'];
          throw new Error(`PDF inválido "${attachment.filename}": ${validationMessages.join('; ')}`);
        }
      }
    }
  }
}
