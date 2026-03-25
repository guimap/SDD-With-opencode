/**
 * Interface para estratégias de armazenamento de attachments
 * 
 * Define o contrato para diferentes implementações de storage (Local FS, S3, etc.)
 */
export interface IAttachmentStorageStrategy {
  /**
   * Salva um attachment usando a estratégia configurada
   * 
   * @param content - Conteúdo do arquivo em base64
   * @param filename - Nome original do arquivo (será sanitizado conforme necessário)
   * @param overwrite - Permite sobrescrever arquivo existente (default: true)
   * @returns Promise<string> - Caminho/URI onde foi salvo
   * @throws Error - Se falhar ao salvar
   */
  save(content: string, filename: string, overwrite?: boolean): Promise<string>;
  
  /**
   * Verifica se a configuração necessária está presente
   * 
   * @throws NotDownloadPathException - Se configuração obrigatória estiver ausente
   */
  validateConfiguration(): void;
}