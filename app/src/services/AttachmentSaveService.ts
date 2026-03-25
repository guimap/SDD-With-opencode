import { Attachment } from '../models/Attachment';
import { IAttachmentStorageStrategy } from '../interfaces/IAttachmentStorageStrategy';
import { AttachmentSaveException } from '../exceptions/AttachmentSaveException';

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
        const savedPath = await this.storageStrategy.save(attachment, true);
        
        results.push({
          attachment,
          savedPath,
          success: true
        });
      } catch (error) {
        // Captura primeira falha para propagação
        if (error instanceof AttachmentSaveException) {
          firstFailure = error;
        } else {
          firstFailure = new AttachmentSaveException(
            attachment.filename,
            error instanceof Error ? error.message : String(error)
          );
        }

        // Adiciona resultado de falha
        results.push({
          attachment,
          savedPath: '',
          success: false,
          error: firstFailure.message
        });

        // PROPAGAÇÃO OBRIGATÓRIA: Interrompe pipeline lançando exceção
        // Conforme spec: "nenhum attachment adicional DEVE ser processado após a falha"
        throw firstFailure;
      }
    }

    // Se chegou aqui, todos foram salvos com sucesso
    return {
      success: true,
      results,
      totalProcessed: attachments.length,
      totalSaved: results.length,
      firstFailure: undefined,
      errorMessage: undefined
    };
  }

  /**
   * Verifica se attachment é um PDF válido elegível para salvamento
   * 
   * @param attachment - Attachment a verificar
   * @returns true se for PDF válido
   */
  private isValidPdfAttachment(attachment: Attachment): boolean {
    // Deve ser PDF e ter passado na validação
    const isPdf = attachment.mimeType === 'application/pdf' || 
                  attachment.filename.toLowerCase().endsWith('.pdf');
    
    return isPdf && attachment.isValidPdf === true;
  }

  /**
   * Conta quantos attachments são elegíveis para salvamento
   * 
   * @param attachments - Lista de attachments
   * @param onlyValid - Se deve contar apenas válidos
   * @returns Número de attachments elegíveis
   */
  countEligibleAttachments(attachments: Attachment[], onlyValid: boolean = true): number {
    if (!onlyValid) {
      return attachments.length;
    }

    return attachments.filter(attachment => 
      this.isValidPdfAttachment(attachment)
    ).length;
  }
}