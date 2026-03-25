/**
 * Exceção lançada quando configuração obrigatória de storage está ausente
 * 
 * Conforme especificado, deve ser lançada quando:
 * - ATTACHMENT_SAVE_DIR não está definida para Local Storage
 * - ATTACHMENT_BUCKET não está definida para S3 Storage
 */
export class NotDownloadPathException extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotDownloadPathException';
  }
}