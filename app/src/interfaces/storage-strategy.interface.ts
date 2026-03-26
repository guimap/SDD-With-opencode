/**
 * Interface for attachment storage strategies
 * Based on OpenSpec requirement: "Definir interface de strategy de storage para salvar attachments (save com overwrite, entrada base64 + filename)"
 */
export interface IStorageStrategy {
  /**
   * Saves an attachment to storage
   * @param base64Content - The attachment content encoded in base64
   * @param filename - Original filename (will be sanitized if needed)
   * @param overwrite - Whether to allow overwrite (default: true)
   * @returns Promise<string> - The saved file path/location
   * @throws Error if save fails
   */
  save(base64Content: string, filename: string, overwrite?: boolean): Promise<string>;
}

/**
 * Configuration interface for Local storage strategy
 */
export interface ILocalStorageConfig {
  saveDir: string; // ATTACHMENT_SAVE_DIR
}

/**
 * Configuration interface for S3 storage strategy
 */
export interface IS3StorageConfig {
  bucket: string;   // ATTACHMENT_BUCKET
  prefix?: string;  // ATTACHMENT_PREFIX (optional)
}