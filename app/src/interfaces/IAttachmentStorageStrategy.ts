/**
 * Interface para estratégias de storage de attachments
 */
export interface IAttachmentStorageStrategy {
  /**
   * Salva um attachment no storage
   * @param filename Nome original do arquivo (será sanitizado)
   * @param content Conteúdo do arquivo em base64
   * @returns Caminho onde o arquivo foi salvo
   * @throws AttachmentSaveException se falhar ao salvar
   */
  save(filename: string, content: string): Promise<string>;
  
  /**
   * Valida se a configuração do storage está presente
   * @throws NotDownloadPathException se configuração obrigatória estiver ausente
   */
  validateConfig(): void;
}