import { Attachment } from '../models/Attachment';
import { IStorageStrategy } from '../interfaces/IStorageStrategy';
import { StorageStrategySelector } from '../services/StorageStrategySelector';

/**
 * Resultado do salvamento de attachments
 */
export interface AttachmentSaveResult {
  /** Indica se salvamento foi bem sucedido */
  success: boolean;
  /** Lista de attachments salvos com sucesso */
  savedAttachments?: SavedAttachmentInfo[];
  /** Mensagem de erro (quando success=false) */
  error?: string;
  /** Detalhes do erro (quando success=false) */
  details?: string;
}

/**
 * Informações sobre attachment salvo
 */
export interface SavedAttachmentInfo {
  /** Nome original do arquivo */
  filename: string;
  /** Caminho ou URI onde foi salvo */
  savedPath: string;
  /** Tamanho do arquivo em bytes */
  size: number;
}

/**
 * Pipeline para salvamento de attachments PDF válidos
 * 
 * Processa attachments que passaram pela validação de PDF,
 * aplica limite de tamanho configurável e salva usando a strategy configurada.
 */
export class AttachmentSavePipeline {
  private readonly storageStrategy: IStorageStrategy;
  private readonly maxSizeMB: number;

  constructor(storageStrategy?: IStorageStrategy) {
    // Usa strategy fornecida ou seleciona automaticamente
    this.storageStrategy = storageStrategy || StorageStrategySelector.selectStrategy();
    
    // Obtém limite de tamanho configurável ou usa default de 10MB
    this.maxSizeMB = this.getMaxAttachmentSizeMB();
  }

  /**
   * Processa lista de attachments, salvando apenas os PDF válidos
   * 
   * @param attachments - Lista de attachments do email
   * @returns Resultado do processamento
   */
  async processAttachments(attachments: Attachment[]): Promise<AttachmentSaveResult> {
    try {
      const savedAttachments: SavedAttachmentInfo[] = [];
      
      // Filtrar apenas PDFs válidos
      const validPdfAttachments = attachments.filter(attachment => 
        this.isValidPdfForSaving(attachment)
      );

      // Se não há PDFs válidos, retorna sucesso sem salvamento
      if (validPdfAttachments.length === 0) {
        return {
          success: true,
          savedAttachments: []
        };
      }

      // Processar cada attachment válido
      for (const attachment of validPdfAttachments) {
        try {
          // Verificar limite de tamanho
          this.validateAttachmentSize(attachment);
          
          // Salvar usando strategy configurada
          const savedPath = await this.storageStrategy.save(
            attachment.content, 
            attachment.filename, 
            true // Sempre permitir overwrite conforme spec
          );

          savedAttachments.push({
            filename: attachment.filename,
            savedPath,
            size: attachment.size
          });
        } catch (error) {
          // Qualquer falha deve interromper a pipeline
          const errorMessage = error instanceof Error ? error.message : String(error);
          return {
            success: false,
            error: `Falha ao salvar attachment ${attachment.filename}: ${errorMessage}`,
            details: error instanceof Error ? error.stack : undefined
          };
        }
      }

      return {
        success: true,
        savedAttachments
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      return {
        success: false,
        error: `Erro no pipeline de salvamento: ${errorMessage}`,
        details: error instanceof Error ? error.stack : undefined
      };
    }
  }

  /**
   * Verifica se attachment é PDF válido e elegível para salvamento
   */
  private isValidPdfForSaving(attachment: Attachment): boolean {
    // Deve ser PDF
    const isPdf = attachment.mimeType === 'application/pdf' || 
                  attachment.filename.toLowerCase().endsWith('.pdf');
    
    // Deve ter passado na validação de PDF
    const isValid = attachment.isValidPdf === true;
    
    return isPdf && isValid;
  }

  /**
   * Valida se attachment está dentro do limite de tamanho
   */
  private validateAttachmentSize(attachment: Attachment): void {
    const maxSizeBytes = this.maxSizeMB * 1024 * 1024;
    
    if (attachment.size > maxSizeBytes) {
      throw new Error(
        `Attachment ${attachment.filename} excede limite de ${this.maxSizeMB}MB ` +
        `(${(attachment.size / 1024 / 1024).toFixed(2)}MB)`
      );
    }
  }

  /**
   * Obtém limite máximo de attachment configurado
   */
  private getMaxAttachmentSizeMB(): number {
    const envValue = process.env.MAX_ATTACHMENT_SIZE_MB;
    
    if (!envValue) {
      return 10; // Default 10MB conforme spec
    }
    
    const parsed = parseFloat(envValue);
    if (isNaN(parsed) || parsed <= 0) {
      return 10; // Fallback para default se valor inválido
    }
    
    return parsed;
  }

  /**
   * Cria pipeline com validação early de configuração
   * 
   * Útil para handler/CLI validar configuração antes de processar.
   * 
   * @returns Nova instância do pipeline
   * @throws NotDownloadPathException se configuração inválida
   */
  static createWithValidation(): AttachmentSavePipeline {
    // Valida configuração antes de criar
    StorageStrategySelector.validateStorageConfiguration();
    
    return new AttachmentSavePipeline();
  }
}