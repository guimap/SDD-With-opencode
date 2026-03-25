import { NotDownloadPathException } from '../models/exceptions/NotDownloadPathException';

/**
 * Configuração de storage validada
 */
export interface StorageConfiguration {
  /** Tipo de storage configurado */
  type: 'local' | 's3';
  /** Configurações específicas do storage */
  config: LocalStorageConfig | S3StorageConfig;
}

/**
 * Configuração de storage local
 */
export interface LocalStorageConfig {
  /** Diretório base para salvamento de attachments */
  saveDir: string;
}

/**
 * Configuração de storage S3
 */
export interface S3StorageConfig {
  /** Nome do bucket S3 */
  bucket: string;
  /** Prefixo opcional para objetos */
  prefix?: string;
}

/**
 * Serviço para validação de configuração de storage
 * 
 * Valida as variáveis de ambiente obrigatórias conforme especificação:
 * - Para storage local: ATTACHMENT_SAVE_DIR
 * - Para storage S3: ATTACHMENT_BUCKET (ATTACHMENT_PREFIX é opcional)
 * 
 * Lança NotDownloadPathException quando variáveis obrigatórias estão ausentes.
 */
export class ConfigurationValidationService {
  
  /**
   * Valida e retorna configuração de storage baseada nas variáveis de ambiente
   * 
   * A ordem de precedência é:
   * 1. Se ATTACHMENT_SAVE_DIR existe -> storage local
   * 2. Se ATTACHMENT_BUCKET existe -> storage S3
   * 3. Se nenhum existe -> erro NotDownloadPathException
   * 
   * @returns Configuração de storage validada
   * @throws NotDownloadPathException quando configuração obrigatória está ausente
   */
  static validateStorageConfiguration(): StorageConfiguration {
    const attachmentSaveDir = process.env.ATTACHMENT_SAVE_DIR;
    const attachmentBucket = process.env.ATTACHMENT_BUCKET;
    const attachmentPrefix = process.env.ATTACHMENT_PREFIX;
    
    // Prioridade para storage local se ATTACHMENT_SAVE_DIR está definida
    if (attachmentSaveDir) {
      return {
        type: 'local',
        config: {
          saveDir: attachmentSaveDir.trim()
        } as LocalStorageConfig
      };
    }
    
    // Fallback para S3 se ATTACHMENT_BUCKET está definida
    if (attachmentBucket) {
      return {
        type: 's3',
        config: {
          bucket: attachmentBucket.trim(),
          prefix: attachmentPrefix?.trim()
        } as S3StorageConfig
      };
    }
    
    // Nenhuma configuração válida encontrada
    throw NotDownloadPathException.forUnconfiguredStorage();
  }
  
  /**
   * Valida especificamente configuração de storage local
   * 
   * @throws NotDownloadPathException quando ATTACHMENT_SAVE_DIR está ausente
   */
  static validateLocalStorage(): LocalStorageConfig {
    const attachmentSaveDir = process.env.ATTACHMENT_SAVE_DIR;
    
    if (!attachmentSaveDir || attachmentSaveDir.trim() === '') {
      throw NotDownloadPathException.forLocalStorage();
    }
    
    return {
      saveDir: attachmentSaveDir.trim()
    };
  }
  
  /**
   * Valida especificamente configuração de storage S3
   * 
   * @throws NotDownloadPathException quando ATTACHMENT_BUCKET está ausente
   */
  static validateS3Storage(): S3StorageConfig {
    const attachmentBucket = process.env.ATTACHMENT_BUCKET;
    const attachmentPrefix = process.env.ATTACHMENT_PREFIX;
    
    if (!attachmentBucket || attachmentBucket.trim() === '') {
      throw NotDownloadPathException.forS3Storage();
    }
    
    return {
      bucket: attachmentBucket.trim(),
      prefix: attachmentPrefix?.trim()
    };
  }
  
  /**
   * Valida limite máximo de attachment
   * 
   * @returns Limite em MB (padrão 10MB se não configurado)
   */
  static validateMaxAttachmentSize(): number {
    const maxAttachmentSizeMB = process.env.MAX_ATTACHMENT_SIZE_MB;
    
    if (!maxAttachmentSizeMB) {
      return 10; // Default 10MB
    }
    
    const parsed = parseInt(maxAttachmentSizeMB, 10);
    
    if (isNaN(parsed) || parsed <= 0) {
      return 10; // Fallback para default em caso de valor inválido
    }
    
    return parsed;
  }
  
  /**
   * Executa validação completa de todas as configurações obrigatórias
   * 
   * @returns Configuração completa validada
   * @throws NotDownloadPathException quando alguma configuração obrigatória está ausente
   */
  static validateAll(): {
    storage: StorageConfiguration;
    maxAttachmentSizeMB: number;
  } {
    return {
      storage: this.validateStorageConfiguration(),
      maxAttachmentSizeMB: this.validateMaxAttachmentSize()
    };
  }
}