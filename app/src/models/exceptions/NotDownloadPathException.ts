/**
 * Exceção lançada quando variáveis obrigatórias de storage estão ausentes
 * 
 * Esta exceção é lançada quando:
 * - ATTACHMENT_SAVE_DIR não está definida para storage local
 * - ATTACHMENT_BUCKET não está definida para storage S3
 * - Configuração de storage está incompleta
 */
export class NotDownloadPathException extends Error {
  /**
   * Tipo de storage que falhou na validação
   */
  public readonly storageType: 'local' | 's3' | 'unknown';
  
  /**
   * Variável de ambiente ausente
   */
  public readonly missingVariable: string;
  
  /**
   * Cria nova instância da exceção
   * 
   * @param message Mensagem da exceção
   * @param storageType Tipo de storage que falhou
   * @param missingVariable Variável de ambiente ausente
   */
  constructor(
    message: string, 
    storageType: 'local' | 's3' | 'unknown' = 'unknown', 
    missingVariable: string = ''
  ) {
    super(message);
    this.name = 'NotDownloadPathException';
    this.storageType = storageType;
    this.missingVariable = missingVariable;
    
    // Mantém stack trace limpo
    Error.captureStackTrace(this, NotDownloadPathException);
  }
  
  /**
   * Cria exceção para storage local
   * 
   * @returns Instância configurada para erro de storage local
   */
  static forLocalStorage(): NotDownloadPathException {
    return new NotDownloadPathException(
      'Variável obrigatória ATTACHMENT_SAVE_DIR não está definida para storage local',
      'local',
      'ATTACHMENT_SAVE_DIR'
    );
  }
  
  /**
   * Cria exceção para storage S3
   * 
   * @returns Instância configurada para erro de storage S3
   */
  static forS3Storage(): NotDownloadPathException {
    return new NotDownloadPathException(
      'Variável obrigatória ATTACHMENT_BUCKET não está definida para storage S3',
      's3',
      'ATTACHMENT_BUCKET'
    );
  }
  
  /**
   * Cria exceção genérica para storage não configurado
   * 
   * @returns Instância configurada para erro genérico de storage
   */
  static forUnconfiguredStorage(): NotDownloadPathException {
    return new NotDownloadPathException(
      'Configuração de storage não definida - nenhuma estratégia de storage válida encontrada',
      'unknown',
      ''
    );
  }
}