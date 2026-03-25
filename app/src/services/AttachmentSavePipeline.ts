import { Attachment } from '../models/Attachment';
import { IAttachmentStorageStrategy } from '../interfaces';
import { SizeConfigUtil } from '../utils/SizeConfigUtil';

/**
 * Resultado do salvamento de attachment
 */
export interface AttachmentSaveResult {
  /** Nome do arquivo salvo */
  filename: string;
  /** Caminho/URI onde foi salvo */
  savedPath: string;
  /** Tamanho do arquivo salvo em bytes */
  size: number;
  /** Indica se operação foi bem-sucedida */
  success: boolean;
  /** Mensagem de erro se falhou */
  error?: string;
}

/**
 * Pipeline para salvar attachments válidos usando estratégia configurada
 * 
 * Esta etapa do pipeline deve ser executada APÓS a validação de PDF,
 * recebendo apenas attachments que foram considerados válidos.
 */
export class AttachmentSavePipeline {
  private readonly maxSizeMB: number;

  constructor(
    private storageStrategy: IAttachmentStorageStrategy,
    maxSizeMB?: number
  ) {
    // Usa configuração centralizada do limite de tamanho
    this.maxSizeMB = SizeConfigUtil.getMaxAttachmentSizeMB(maxSizeMB);
  }

  /**
   * Executa o pipeline de salvamento para attachments PDF válidos
   * 
   * @param attachments - Lista de attachments a processar
   * @returns Array com resultados do salvamento
   * @throws Error - Se falhar ao salvar qualquer attachment, interrompe a pipeline
   */
  async execute(attachments: Attachment[]): Promise<AttachmentSaveResult[]> {
    // Primeiro valida configuração da estratégia
    this.storageStrategy.validateConfig();

    const results: AttachmentSaveResult[] = [];
    
    // Filtra apenas PDFs válidos conforme especificação
    const validPdfAttachments = attachments.filter(attachment => 
      this.isPdfAttachment(attachment) && 
      attachment.isValidPdf &&
      this.isWithinSizeLimit(attachment)
    );

    // Processa cada attachment válido
    for (const attachment of validPdfAttachments) {
      try {
        // Salva usando a estratégia configurada
        const savedPath = await this.storageStrategy.save(
          attachment.content, 
          attachment.filename
        );

        // Adiciona resultado de sucesso
        results.push({
          filename: attachment.filename,
          savedPath,
          size: attachment.size,
          success: true
        });

      } catch (error) {
        // Conforme especificação: falha no salvamento deve interromper pipeline
        const errorMessage = error instanceof Error ? error.message : String(error);
        
        // Adiciona resultado de falha
        results.push({
          filename: attachment.filename,
          savedPath: '',
          size: attachment.size,
          success: false,
          error: errorMessage
        });

        // Lança exceção para interromper pipeline
        throw new Error(`Falha ao salvar attachment "${attachment.filename}": ${errorMessage}`);
      }
    }

    return results;
  }

  /**
   * Verifica se attachment é PDF e deve ser processado
   */
  private isPdfAttachment(attachment: Attachment): boolean {
    return attachment.mimeType === 'application/pdf' || 
           attachment.filename.toLowerCase().endsWith('.pdf');
  }

  /**
   * Verifica se attachment está dentro do limite de tamanho configurado
   */
  private isWithinSizeLimit(attachment: Attachment): boolean {
    return SizeConfigUtil.isWithinSizeLimit(attachment.size, this.maxSizeMB);
  }

  /**
   * Executa salvamento de um único attachment
   * 
   * @param attachment - Attachment a salvar
   * @returns Resultado do salvamento
   */
  async saveOne(attachment: Attachment): Promise<AttachmentSaveResult> {
    if (!this.isPdfAttachment(attachment)) {
      throw new Error(`Attachment "${attachment.filename}" não é PDF`);
    }

    if (!attachment.isValidPdf) {
      throw new Error(`Attachment "${attachment.filename}" não passou na validação PDF`);
    }

    if (!this.isWithinSizeLimit(attachment)) {
      const errorMessage = SizeConfigUtil.getSizeExceededMessage(attachment.size, this.maxSizeMB);
      throw new Error(`Attachment "${attachment.filename}" excede limite de tamanho: ${errorMessage}`);
    }

    try {
      const savedPath = await this.storageStrategy.save(
        attachment.content, 
        attachment.filename
      );

      return {
        filename: attachment.filename,
        savedPath,
        size: attachment.size,
        success: true
      };
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      return {
        filename: attachment.filename,
        savedPath: '',
        size: attachment.size,
        success: false,
        error: errorMessage
      };
    }
  }
}