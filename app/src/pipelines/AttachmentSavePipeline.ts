import { Attachment } from '../models/Attachment';
import { IAttachmentStorageStrategy } from '../interfaces/IAttachmentStorageStrategy';

/**
 * Resultado do salvamento de attachments
 */
export interface AttachmentSaveResult {
  /** Indica se salvamento foi bem sucedido */
  success: boolean;
  /** Nome do arquivo */
  filename: string;
  /** Caminho onde foi salvo */
  savedPath: string;
  /** Mensagem adicional */
  message?: string;
  /** Erro se houver */
  error?: string;
}

/**
 * Pipeline de salvamento de attachments
 * Coordena o salvamento de attachments usando a estratégia configurada
 */
export class AttachmentSavePipeline {
  constructor(private strategy: IAttachmentStorageStrategy) {
    this.strategy.validateConfiguration();
  }

  /**
   * Salva um attachment único
   */
  async save(filename: string, content: string): Promise<AttachmentSaveResult> {
    try {
      const savedPath = await this.strategy.save(filename, content);
      return {
        success: true,
        filename,
        savedPath,
        message: 'Arquivo salvo com sucesso'
      };
    } catch (error) {
      return {
        success: false,
        filename,
        savedPath: '',
        error: error instanceof Error ? error.message : 'Erro desconhecido'
      };
    }
  }

  /**
   * Salva múltiplos attachments
   */
  async saveMultiple(attachments: Attachment[]): Promise<AttachmentSaveResult[]> {
    const results: AttachmentSaveResult[] = [];
    
    for (const attachment of attachments) {
      const result = await this.save(attachment.filename, attachment.content);
      results.push(result);
      
      if (!result.success) {
        // Interrompe no primeiro erro conforme especificação
        break;
      }
    }
    
    return results;
  }
}
