/**
 * Exceção lançada quando falha ao salvar um attachment
 * 
 * Esta exceção deve ser propagada pela pipeline para interromper o processamento
 * quando ocorre qualquer erro durante o salvamento de attachments válidos.
 */
export class AttachmentSaveException extends Error {
  /** Arquivo que falhou ao ser salvo */
  readonly filename: string;
  /** Detalhes técnicos do erro */
  readonly details: string;
  /** Código de erro específico */
  readonly errorCode: string;

  constructor(filename: string, details: string, errorCode: string = 'ATTACHMENT_SAVE_FAILED') {
    const message = `Falha ao salvar attachment "${filename}": ${details}`;
    super(message);
    
    this.name = 'AttachmentSaveException';
    this.filename = filename;
    this.details = details;
    this.errorCode = errorCode;
    
    // Preserva o stack trace
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, AttachmentSaveException);
    }
  }

  /**
   * Cria exceção para falha de permissão de escrita
   */
  static forPermissionError(filename: string, details: string): AttachmentSaveException {
    return new AttachmentSaveException(filename, details, 'PERMISSION_DENIED');
  }

  /**
   * Cria exceção para falha de espaço em disco
   */
  static forDiskSpaceError(filename: string, details: string): AttachmentSaveException {
    return new AttachmentSaveException(filename, details, 'DISK_SPACE_FULL');
  }

  /**
   * Cria exceção para falha de rede (S3)
   */
  static forNetworkError(filename: string, details: string): AttachmentSaveException {
    return new AttachmentSaveException(filename, details, 'NETWORK_ERROR');
  }

  /**
   * Cria exceção para falha de configuração
   */
  static forConfigurationError(filename: string, details: string): AttachmentSaveException {
    return new AttachmentSaveException(filename, details, 'CONFIGURATION_ERROR');
  }
}