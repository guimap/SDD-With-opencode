import * as fs from 'fs/promises';
import * as path from 'path';
import { IStorageStrategy, ILocalStorageConfig } from '../interfaces/storage-strategy.interface';

/**
 * Local filesystem storage strategy implementation
 * Based on OpenSpec requirement: "Implementar LocalStorageStrategy usando ATTACHMENT_SAVE_DIR, com sanitização de filename e overwrite permitido"
 */
export class LocalStorageStrategy implements IStorageStrategy {
  constructor(private config: ILocalStorageConfig) {
    if (!config.saveDir) {
      throw new Error('NotDownloadPathException: ATTACHMENT_SAVE_DIR is required for local storage');
    }
  }

  /**
   * Sanitizes filename to prevent path traversal and other security issues
   */
  private sanitizeFilename(filename: string): string {
    // Remove any path traversal attempts and normalize
    const basename = path.basename(filename);
    // Replace potentially problematic characters
    return basename.replace(/[^a-zA-Z0-9._-]/g, '_');
  }

  async save(base64Content: string, filename: string, overwrite: boolean = true): Promise<string> {
    try {
      // Sanitize filename
      const sanitizedFilename = this.sanitizeFilename(filename);
      const fullPath = path.join(this.config.saveDir, sanitizedFilename);

      // Ensure directory exists
      await fs.mkdir(this.config.saveDir, { recursive: true });

      // Check if file exists and overwrite is disabled
      if (!overwrite) {
        try {
          await fs.access(fullPath);
          throw new Error(`File ${sanitizedFilename} already exists and overwrite is disabled`);
        } catch (error: any) {
          // If file doesn't exist, continue with save
          if (error.code !== 'ENOENT') {
            throw error;
          }
        }
      }

      // Decode base64 and save
      const buffer = Buffer.from(base64Content, 'base64');
      await fs.writeFile(fullPath, buffer);

      return fullPath;
    } catch (error: any) {
      throw new Error(`Failed to save attachment to local storage: ${error.message}`);
    }
  }
}