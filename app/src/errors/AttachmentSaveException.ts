/**
 * Exceção lançada quando falha ao salvar attachment
 */
export class AttachmentSaveException extends Error {
  constructor(message: string, public readonly cause?: Error) {
    super(message);
    this.name = 'AttachmentSaveException';
  }
}