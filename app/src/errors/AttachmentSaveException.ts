/**
 * Exceção para falhas no salvamento de attachments
 */
export class AttachmentSaveException extends Error {
  public readonly filename?: string;
  public readonly details?: string;

  constructor(message: string, cause?: Error, filename?: string) {
    super(message);
    this.name = 'AttachmentSaveException';
    this.filename = filename;
    this.details = cause?.message;
    
    if (cause) {
      this.stack = cause.stack;
    }
  }
}
