/**
 * Exceção lançada quando configuração de storage obrigatória está ausente
 */
export class NotDownloadPathException extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotDownloadPathException';
  }
}