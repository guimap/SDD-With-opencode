/**
 * Interface para estratégias de storage de attachments
 * Define o contrato para salvar attachments PDF válidos em diferentes tipos de storage
 */
export interface IAttachmentStorageStrategy {
  /**
   * Salva um attachment no storage configurado
   * @param filename Nome do arquivo original (será sanitizado conforme necessário)
   * @param content Conteúdo do arquivo em base64
   * @param overwrite Se deve sobrescrever arquivo existente (padrão: true)
   * @returns Promise que resolve para o caminho/identificador onde o arquivo foi salvo
   * @throws Error se falhar ao salvar (ex.: falta de permissão, espaço, erro de rede)
   */
  save(filename: string, content: string, overwrite?: boolean): Promise<string>;

  /**
   * Valida se a configuração necessária para esta estratégia está presente
   * @returns true se a configuração está válida
   * @throws NotDownloadPathException se a configuração obrigatória estiver ausente
   */
  validateConfiguration(): boolean;
}

/**
 * Resultado de uma operação de salvamento
 */
export interface AttachmentSaveResult {
  /** Caminho ou identificador onde o arquivo foi salvo */
  savedPath: string;
  /** Se o arquivo foi sobrescrito */
  wasOverwritten: boolean;
  /** Tamanho final salvo em bytes */
  savedSizeBytes: number;
}

/**
 * Configuração base para storage strategies
 */
export interface StorageConfiguration {
  /** Limite máximo de tamanho em MB */
  maxSizeMB?: number;
}

/**
 * Configuração específica para Local Storage
 */
export interface LocalStorageConfiguration extends StorageConfiguration {
  /** Diretório base para salvar attachments */
  saveDirectory: string;
}

/**
 * Configuração específica para S3 Storage
 */
export interface S3StorageConfiguration extends StorageConfiguration {
  /** Bucket S3 */
  bucket: string;
  /** Prefixo opcional para as chaves */
  prefix?: string;
  /** Região AWS (opcional, usa default se não especificado) */
  region?: string;
}