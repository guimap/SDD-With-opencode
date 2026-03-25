/**
 * Exceção lançada quando falta configuração obrigatória de storage
 * Conforme especificado nas requirements, deve ser lançada quando:
 * - ATTACHMENT_SAVE_DIR estiver ausente para storage Local
 * - ATTACHMENT_BUCKET estiver ausente para storage S3
 */
export class NotDownloadPathException extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotDownloadPathException';
    
    // Mantém stack trace no Node.js
    if (Error.captureStackTrace) {
      Error.captureStackTrace(this, NotDownloadPathException);
    }
  }
}