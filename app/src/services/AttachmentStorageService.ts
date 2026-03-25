import { StorageConfig } from './ConfigService';

/**
 * Interface para resultado de salvamento
 */
export interface SaveResult {
  success: boolean;
  filePath?: string;
  error?: string;
}

/**
 * Serviço mockado de storage para attachments
 * 
 * Simula o comportamento de salvamento para testes de integração.
 * Na implementação real, isso seria substituído pelas strategies reais.
 */
export class AttachmentStorageService {
  private config: StorageConfig;

  constructor(config: StorageConfig) {
    this.config = config;
  }

  /**
   * Simula salvamento de attachment
   * 
   * @param filename - Nome do arquivo
   * @param content - Conteúdo base64 do arquivo
   * @param size - Tamanho do arquivo em bytes
   * @returns Resultado do salvamento
   */
  async saveAttachment(filename: string, content: string, size: number): Promise<SaveResult> {
    try {
      // Valida tamanho do arquivo
      if (size > this.config.maxSizeMB * 1024 * 1024) {
        throw new Error(`Arquivo excede limite de ${this.config.maxSizeMB}MB`);
      }

      // Valida content (deve ser base64)
      if (!this.isValidBase64(content)) {
        throw new Error('Conteúdo deve estar em formato base64');
      }

      // Simula salvamento baseado na configuração
      if (this.config.type === 'local') {
        const filePath = `${this.config.local!.saveDir}/${filename}`;
        return {
          success: true,
          filePath
        };
      } else {
        const s3Key = this.config.s3!.prefix 
          ? `${this.config.s3!.prefix}/${filename}`
          : filename;
        const filePath = `s3://${this.config.s3!.bucket}/${s3Key}`;
        return {
          success: true,
          filePath
        };
      }
    } catch (error) {
      return {
        success: false,
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }

  /**
   * Valida se string está em formato base64
   */
  private isValidBase64(content: string): boolean {
    try {
      // Remove quebras de linha e espaços
      const cleaned = content.replace(/[\r\n\s]/g, '');
      // Verifica se é base64 válido
      const decoded = Buffer.from(cleaned, 'base64').toString('base64');
      return cleaned === decoded;
    } catch {
      return false;
    }
  }

  /**
   * Simula falha de salvamento para testes
   */
  static createFailingInstance(): AttachmentStorageService {
    const failingService = new AttachmentStorageService({
      type: 'local',
      local: { saveDir: '/nonexistent' },
      maxSizeMB: 10
    });

    // Override do método save para simular falha
    failingService.saveAttachment = async () => {
      return {
        success: false,
        error: 'Simulated storage failure'
      };
    };

    return failingService;
  }
}