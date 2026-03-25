import { IAttachmentStorageStrategy } from '../interfaces/IAttachmentStorageStrategy';
import { NotDownloadPathException } from '../models/NotDownloadPathException';

/**
 * Estratégia temporária/mock para Local Storage
 * TODO: Task 2.2 implementará LocalStorageStrategy completa
 */
class MockLocalStorageStrategy implements IAttachmentStorageStrategy {
  validateConfiguration(): void {
    if (!process.env.ATTACHMENT_SAVE_DIR) {
      throw new NotDownloadPathException('Variável obrigatória ATTACHMENT_SAVE_DIR não definida para Local Storage');
    }
  }

  async save(_content: string, filename: string, _overwrite?: boolean): Promise<string> {
    // Mock: simulação para permitir testes da pipeline
    return `/mock/local/path/${filename}`;
  }
}

/**
 * Estratégia temporária/mock para S3 Storage  
 * TODO: Task 2.3 implementará S3StorageStrategy completa
 */
class MockS3StorageStrategy implements IAttachmentStorageStrategy {
  validateConfiguration(): void {
    if (!process.env.ATTACHMENT_BUCKET) {
      throw new NotDownloadPathException('Variável obrigatória ATTACHMENT_BUCKET não definida para S3 Storage');
    }
  }

  async save(_content: string, filename: string, _overwrite?: boolean): Promise<string> {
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

    // Se nenhuma configuração válida, lança exceção
    throw new NotDownloadPathException(
      'Nenhuma estratégia de storage configurada. Defina ATTACHMENT_SAVE_DIR para Local Storage ou ATTACHMENT_BUCKET para S3 Storage.'
    );
  }

  /**
   * Valida configurações de storage no início da execução
   * 
   * @throws NotDownloadPathException se configuração inválida
   */
  static validateStorageConfiguration(): void {
    // Tenta criar estratégia para validar configuração
    this.createStrategy().validateConfiguration();
  }
}