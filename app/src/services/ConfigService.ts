import { NotDownloadPathException } from '../exceptions/NotDownloadPathException';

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
    const env = envOverride || process.env;

    // Configuração de tamanho máximo
    const maxSizeMB = parseInt(env.MAX_ATTACHMENT_SIZE_MB || '10', 10);

    // Determina tipo de storage baseado na presença de variáveis
    if (env.ATTACHMENT_SAVE_DIR) {
      // Storage local
      return {
        type: 'local',
        local: {
          saveDir: env.ATTACHMENT_SAVE_DIR
        },
        maxSizeMB
      };
    } else if (env.ATTACHMENT_BUCKET) {
      // Storage S3
      return {
        type: 's3',
        s3: {
          bucket: env.ATTACHMENT_BUCKET,
          prefix: env.ATTACHMENT_PREFIX
        },
        maxSizeMB
      };
    } else {
      // Nenhuma configuração encontrada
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