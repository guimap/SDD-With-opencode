/**
 * Interface para estratégias de storage de attachments
 */
export interface IAttachmentStorageStrategy {
  /**
   * Valida se a configuração do storage está presente
   * @throws Error se configuração estiver ausente ou inválida
   */
  validateConfig(): void;

  /**
   * Salva um attachment
   * @param content - Conteúdo do arquivo em base64
   * @param filename - Nome original do arquivo
   * @returns Promise com o caminho/URI onde o arquivo foi salvo
   * @throws Error se falhar ao salvar
   */
  save(content: string, filename: string): Promise<string>;
}