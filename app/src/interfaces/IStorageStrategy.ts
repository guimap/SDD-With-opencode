/**
 * Interface para estratégias de storage de attachments
 * Implementa o padrão Strategy para diferentes tipos de armazenamento
 */
export interface IStorageStrategy {
  /**
   * Salva um attachment no storage configurado
   * @param fileContent Conteúdo do arquivo em base64
   * @param filename Nome do arquivo para salvamento
   * @returns Promise com o caminho/ID onde o arquivo foi salvo
   * @throws Error se falhar ao salvar
   */
  save(fileContent: string, filename: string): Promise<string>;

  /**
   * Valida se a configuração necessária está presente
   * @throws NotDownloadPathException se configuração obrigatória estiver ausente
   */
  validateConfig(): void;
}

/**
 * Exceção lançada quando configuração de storage está ausente ou inválida
 */
export class NotDownloadPathException extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'NotDownloadPathException';
  }
}