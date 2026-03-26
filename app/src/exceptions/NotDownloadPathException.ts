/**
 * Exceção lançada quando variável obrigatória de storage não está configurada
 * 
 * Baseada na especificação save-email-attachments/spec.md:
 * - Local storage requer ATTACHMENT_SAVE_DIR
 * - S3 storage requer ATTACHMENT_BUCKET
 */
export class NotDownloadPathException extends Error {
  public readonly missingVariable: string;
  public readonly storageType: 'local' | 's3' | 'unknown';

  constructor(missingVariable: string, storageType: 'local' | 's3' | 'unknown' = 'unknown') {
    const message = `Configuração de storage ausente: ${missingVariable}`;
    super(message);
    
    this.name = 'NotDownloadPathException';
    this.missingVariable = missingVariable;
    this.storageType = storageType;
    
    // Captura stack trace adequadamente
    Error.captureStackTrace(this, NotDownloadPathException);
  }

  /**
   * Cria exceção para storage local
   */
  static forLocalStorage(): NotDownloadPathException {
    return new NotDownloadPathException('ATTACHMENT_SAVE_DIR', 'local');
  }

  /**
   * Cria exceção para storage S3
   */
  static forS3Storage(): NotDownloadPathException {
    return new NotDownloadPathException('ATTACHMENT_BUCKET', 's3');
  }
}