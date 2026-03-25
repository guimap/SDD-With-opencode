/**
 * Exceção lançada quando configuração de storage obrigatória está ausente
 */
export class NotDownloadPathException extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotDownloadPathException';
  }
}

/**
 * Exceção lançada quando falha ao salvar attachment
 */
export class AttachmentSaveException extends Error {
  constructor(message: string, public readonly cause?: Error) {
    super(message);
    this.name = 'AttachmentSaveException';
  }
}