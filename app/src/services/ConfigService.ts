import { NotDownloadPathException } from '../exceptions/NotDownloadPathException';
import * as EnvConfig from '../config/EnvConfig';

/**
 * Configuração de storage para attachments
 */
export interface StorageConfig {
  type: 'local' | 's3';
  local?: {
    saveDir: string;
  };
  s3?: {
    bucket: string;
    prefix?: string;
  };
  maxSizeMB: number;
}

/**
 * Serviço de configuração para validação de variáveis de ambiente
 * 
 * Baseado na especificação save-email-attachments/spec.md:
 * - Valida variáveis obrigatórias no início da execução
 * - Lança NotDownloadPathException quando configuração está ausente
 */
export class ConfigService {
  /**
   * Valida e retorna configuração de storage
   * 
   * @param envOverride - Override de variáveis de ambiente para testes
   * @returns Configuração validada
   * @throws NotDownloadPathException quando variáveis obrigatórias estão ausentes
   */
  static validateStorageConfig(envOverride?: Record<string, string | undefined>): StorageConfig {
    // When envOverride is provided, use it directly (for DI/testing)
    if (envOverride) {
      return this._validateFromEnvMap(envOverride);
    }

    // Otherwise, delegate to EnvConfig
    const maxSizeMB = EnvConfig.getMaxSizeMB();

    if (EnvConfig.isLocal()) {
      return {
        type: 'local',
        local: { saveDir: EnvConfig.getAttachmentSaveDir() },
        maxSizeMB
      };
    } else if (EnvConfig.isS3()) {
      return {
        type: 's3',
        s3: {
          bucket: EnvConfig.getAttachmentBucket(),
          prefix: EnvConfig.getAttachmentPrefix() || undefined
        },
        maxSizeMB
      };
    } else {
      const storageType = EnvConfig.getStorageTypeEnv();
      if (storageType === 'local' || storageType === undefined) {
        throw NotDownloadPathException.forLocalStorage();
      } else {
        throw NotDownloadPathException.forS3Storage();
      }
    }
  }

  /**
   * Internal: validate from an explicit env map (used by envOverride path)
   */
  private static _validateFromEnvMap(env: Record<string, string | undefined>): StorageConfig {
    const maxSizeMB = parseInt(env.MAX_ATTACHMENT_SIZE_MB || '10', 10);

    if (env.ATTACHMENT_SAVE_DIR) {
      return {
        type: 'local',
        local: { saveDir: env.ATTACHMENT_SAVE_DIR },
        maxSizeMB
      };
    } else if (env.ATTACHMENT_BUCKET) {
      return {
        type: 's3',
        s3: {
          bucket: env.ATTACHMENT_BUCKET,
          prefix: env.ATTACHMENT_PREFIX
        },
        maxSizeMB
      };
    } else {
      if (env.STORAGE_TYPE === 'local' || env.STORAGE_TYPE === undefined) {
        throw NotDownloadPathException.forLocalStorage();
      } else {
        throw NotDownloadPathException.forS3Storage();
      }
    }
  }

  /**
   * Valida configuração no início do handler
   * 
   * Este método deve ser chamado no início do processamento para
   * garantir que todas as variáveis obrigatórias estão presentes.
   * 
   * @param envOverride - Override de variáveis de ambiente para testes
   * @throws NotDownloadPathException quando configuração está ausente
   */
  static validateEarlyStorageConfig(envOverride?: Record<string, string | undefined>): void {
    // Simplesmente tenta obter a configuração
    // Se falhar, a exceção será propagada
    this.validateStorageConfig(envOverride);
  }

  /**
   * Verifica se configuração de storage está presente
   * 
   * @param envOverride - Override de variáveis de ambiente para testes
   * @returns true se configuração está presente, false caso contrário
   */
  static hasStorageConfig(envOverride?: Record<string, string | undefined>): boolean {
    try {
      this.validateStorageConfig(envOverride);
      return true;
    } catch (error) {
      return error instanceof NotDownloadPathException ? false : true;
    }
  }
}