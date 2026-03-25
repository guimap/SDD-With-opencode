import { Attachment } from '../models/Attachment';

/**
 * Interface para estratégias de salvamento de attachments
 * 
 * Define o contrato para salvar attachments em diferentes storages (Local, S3, etc.)
 * As implementações devem lançar AttachmentSaveException em caso de falha.
 */
export interface IAttachmentStorageStrategy {
  /**
   * Salva um attachment no storage configurado
   * 
   * @param attachment - Attachment válido a ser salvo
   * @param allowOverwrite - Permite sobrescrever arquivo existente (default: true)
   * @returns Caminho/URL onde o arquivo foi salvo
   * @throws AttachmentSaveException em caso de falha
   */
  save(attachment: Attachment, allowOverwrite?: boolean): Promise<string>;

  /**
   * Verifica se o storage está corretamente configurado
   * 
   * @throws Error se configuração estiver inválida
   */
  validateConfiguration(): void;
}