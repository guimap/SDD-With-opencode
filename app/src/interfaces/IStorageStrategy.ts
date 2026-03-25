/**
 * Interface para estratégias de storage de attachments
 * 
 * Define o contrato para salvar attachments PDF validados.
 * Implementações devem suportar overwrite e usar filename original.
 */
export interface IStorageStrategy {
  /**
   * Salva um attachment no storage configurado
   * 
   * @param base64Data - Dados do arquivo em formato base64
   * @param filename - Nome original do arquivo (será sanitizado conforme necessário)
   * @param overwrite - Se deve permitir sobrescrita (default: true)
   * @returns Promise<string> - Caminho/identificador onde o arquivo foi salvo
   * @throws Error se falhar ao salvar (para interromper pipeline)
   */
  save(base64Data: string, filename: string, overwrite?: boolean): Promise<string>;

  /**
   * Valida se a strategy está configurada corretamente
   * 
   * Verifica se todas as variáveis de ambiente necessárias estão presentes.
   * Deve ser chamada antes de usar a strategy para falhar early.
   * 
   * @throws NotDownloadPathException se configuração estiver ausente
   */
  validateConfiguration(): void;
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