import { Attachment } from '../models/Attachment';
import { IAttachmentStorageStrategy } from '../interfaces/IAttachmentStorageStrategy';
import { AttachmentSaveException } from '../errors/AttachmentSaveException';

/**
 * Resultado do salvamento de attachments
 */
export interface AttachmentSaveResult {
  /** Attachment processado */
  attachment: Attachment;
  /** Caminho/URL onde foi salvo */
  savedPath: string;
  /** Indica se salvamento foi bem-sucedido */
  success: boolean;
  /** Mensagem de erro (se houver) */
  error?: string;
}

/**
 * Resultado da etapa de salvamento da pipeline
 */
export interface AttachmentSavePipelineResult {
  /** Indica se todos os salvamentos foram bem-sucedidos */
  success: boolean;
  /** Lista de resultados de cada attachment */
  results: AttachmentSaveResult[];
  /** Total de attachments processados */
  totalProcessed: number;
  /** Total de attachments salvos com sucesso */
  totalSaved: number;
  /** Primeira exceção encontrada (se houver falha) */
  firstFailure?: AttachmentSaveException;
  /** Mensagem de erro geral (se houver falha) */
  errorMessage?: string;
}

/**
 * Serviço de salvamento de attachments com propagação de exceções
 * 
 * Implementa a etapa da pipeline que salva attachments PDF válidos.
 * Propaga exceções de falha para interromper a pipeline conforme especificação.
 */
export class AttachmentSaveService {
  constructor(private storageStrategy: IAttachmentStorageStrategy) {}

  /**
   * Salva todos os attachments válidos usando a estratégia configurada
   * 
   * IMPORTANTE: Conforme especificação, este método deve PROPAGAR EXCEÇÕES
   * para interromper a pipeline em caso de falha de salvamento.
   * 
   * @param attachments - Lista de attachments a processar
   * @param saveOnlyValid - Se deve salvar apenas attachments válidos (default: true)
   * @throws AttachmentSaveException - Primeira falha de salvamento encontrada
   * @returns Resultado consolidado do salvamento (apenas se todos sucessos)
   */
  async saveAttachments(
    attachments: Attachment[], 
    saveOnlyValid: boolean = true
  ): Promise<AttachmentSavePipelineResult> {
    
    // Valida configuração do storage antes de iniciar
    this.storageStrategy.validateConfiguration();

    const results: AttachmentSaveResult[] = [];
    let firstFailure: AttachmentSaveException | undefined;

    for (const attachment of attachments) {
      // Filtra apenas PDFs válidos se configurado
      if (saveOnlyValid && !this.isValidPdfAttachment(attachment)) {
        continue;
      }

      try {
        // Tenta salvar o attachment
        const savedPath = await this.storageStrategy.save(attachment.filename, attachment.content, true);
        
        results.push({
          attachment,
          savedPath,
          success: true
        });

      } catch (error) {
        // Captura primeira falha e cria AttachmentSaveException se necessário
        let saveException: AttachmentSaveException;
        
        if (error instanceof AttachmentSaveException) {
          saveException = error;
        } else if (error instanceof Error) {
          saveException = new AttachmentSaveException(
            `Falha ao salvar ${attachment.filename}: ${error.message}`
          );
        } else {
          saveException = new AttachmentSaveException(
            `Falha desconhecida ao salvar ${attachment.filename}`
          );
        }

        results.push({
          attachment,
          savedPath: '',
          success: false,
          error: saveException.message
        });

        // Armazena primeira falha
        if (!firstFailure) {
          firstFailure = saveException;
        }

        // PROPAGA IMEDIATAMENTE conforme especificação
        throw saveException;
      }
    }

    // Constrói resultado consolidado
    const totalProcessed = results.length;
    const totalSaved = results.filter(r => r.success).length;

    return {
      success: totalSaved === totalProcessed && totalProcessed > 0,
      results,
      totalProcessed,
      totalSaved,
      firstFailure,
      errorMessage: firstFailure?.message
    };
  }

  /**
   * Valida se attachment é um PDF válido
   * 
   * @param attachment - Attachment a validar
   * @returns true se é PDF válido
   */
  private isValidPdfAttachment(attachment: Attachment): boolean {
    return attachment.mimeType === 'application/pdf' && 
           attachment.isValidPdf === true;
  }

  /**
   * Valida configuração da estratégia de storage
   * 
   * @throws Error se configuração inválida
   */
  validateConfiguration(): void {
    this.storageStrategy.validateConfiguration();
  }

  /**
   * Salva um attachment único
   * 
   * @param attachment - Attachment a salvar
   * @param allowOverwrite - Se permite sobrescrever arquivo existente
   * @throws AttachmentSaveException se falhar
   * @returns Caminho onde foi salvo
   */
  async saveSingleAttachment(attachment: Attachment, allowOverwrite: boolean = true): Promise<string> {
    // Valida configuração antes de salvar
    this.storageStrategy.validateConfiguration();

    try {
      return await this.storageStrategy.save(attachment.filename, attachment.content, allowOverwrite);
    } catch (error) {
      // Propaga como AttachmentSaveException
      if (error instanceof AttachmentSaveException) {
        throw error;
      } else if (error instanceof Error) {
        throw new AttachmentSaveException(
          `Falha ao salvar ${attachment.filename}: ${error.message}`
        );
      } else {
        throw new AttachmentSaveException(
          `Falha desconhecida ao salvar ${attachment.filename}`
        );
      }
    }
  }
}
