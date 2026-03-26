import { IAttachmentStorageStrategy } from '../interfaces/IAttachmentStorageStrategy';
import { NotDownloadPathException } from '../interfaces/IStorageStrategy';

/**
 * Estratégia temporária/mock para Local Storage
 * TODO: Task 2.2 implementará LocalStorageStrategy completa
 */
class MockLocalStorageStrategy implements IAttachmentStorageStrategy {
  validateConfiguration(): boolean {
    if (!process.env.ATTACHMENT_SAVE_DIR) {
      throw new NotDownloadPathException('Variável obrigatória ATTACHMENT_SAVE_DIR não definida para Local Storage');
    }
    return true;
  }

  async save(filename: string, content: string, _overwrite?: boolean): Promise<string> {
    // Mock: simulação para permitir testes da pipeline
    return `/mock/local/path/${filename}`;
  }
}

/**
 * Estratégia temporária/mock para S3 Storage  
 * TODO: Task 2.3 implementará S3StorageStrategy completa
 */
class MockS3StorageStrategy implements IAttachmentStorageStrategy {
  validateConfiguration(): boolean {
    if (!process.env.ATTACHMENT_BUCKET) {
      throw new NotDownloadPathException('Variável obrigatória ATTACHMENT_BUCKET não definida para S3 Storage');
    }
    return true;
  }

  async save(filename: string, content: string, _overwrite?: boolean): Promise<string> {
    // Mock: simulação para permitir testes da pipeline
    const bucket = process.env.ATTACHMENT_BUCKET;
    const prefix = process.env.ATTACHMENT_PREFIX || '';
    return `s3://${bucket}/${prefix}${filename}`;
  }
}

/**
 * Factory para criar estratégias de storage baseado em configuração
 * TODO: Task 2.4 implementará seleção completa por config/env
 */
export class AttachmentStorageFactory {
  /**
   * Cria estratégia de storage baseada na configuração atual
   * 
   * @returns Estratégia configurada
   * @throws NotDownloadPathException se configuração inválida
   */
  static createStrategy(): IAttachmentStorageStrategy {
    // Prioriza configuração local se ATTACHMENT_SAVE_DIR estiver definida
    if (process.env.ATTACHMENT_SAVE_DIR) {
      return new MockLocalStorageStrategy();
    }
    
    // Senão, tenta S3 se ATTACHMENT_BUCKET estiver definida  
    if (process.env.ATTACHMENT_BUCKET) {
      return new MockS3StorageStrategy();
    }
    
    // Nenhuma configuração válida encontrada
    throw new NotDownloadPathException(
      'Nenhuma configuração de storage válida encontrada. ' +
      'Configure ATTACHMENT_SAVE_DIR (local) ou ATTACHMENT_BUCKET (S3).'
    );
  }

  /**
   * Valida se configuração de storage está presente
   * 
   * @throws NotDownloadPathException se configuração inválida
   */
  static validateConfiguration(): void {
    const hasLocalConfig = Boolean(process.env.ATTACHMENT_SAVE_DIR);
    const hasS3Config = Boolean(process.env.ATTACHMENT_BUCKET);
    
    if (!hasLocalConfig && !hasS3Config) {
      throw new NotDownloadPathException(
        'Configuração de storage ausente. ' +
        'Configure ATTACHMENT_SAVE_DIR (local) ou ATTACHMENT_BUCKET (S3).'
      );
    }
  }
}
