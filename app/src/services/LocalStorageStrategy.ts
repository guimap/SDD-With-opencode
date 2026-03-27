import * as fs from 'fs/promises';
import * as path from 'path';
import { IAttachmentStorageStrategy } from '../interfaces/IAttachmentStorageStrategy';
import { NotDownloadPathException, AttachmentSaveException } from '../errors';
import * as EnvConfig from '../config/EnvConfig';

/**
 * Estratégia de storage que salva attachments no filesystem local
 */
export class LocalStorageStrategy implements IAttachmentStorageStrategy {
  private readonly saveDir: string;

  constructor() {
    this.saveDir = EnvConfig.getAttachmentSaveDir();
  }

  /**
   * Valida se a configuração do storage está presente
   * @returns true se válida
   * @throws NotDownloadPathException se ATTACHMENT_SAVE_DIR não estiver definida
   */
  validateConfiguration(): boolean {
    if (!this.saveDir) {
      throw new NotDownloadPathException(
        'ATTACHMENT_SAVE_DIR environment variable is required for Local storage strategy'
      );
    }
    return true;
  }

  /**
   * Salva um attachment no filesystem local
   * @param filename Nome original do arquivo (será sanitizado)
   * @param content Conteúdo do arquivo em base64
   * @returns Caminho onde o arquivo foi salvo
   * @throws AttachmentSaveException se falhar ao salvar
   */
  async save(filename: string, content: string): Promise<string> {
    try {
      // Sanitizar o nome do arquivo para evitar path traversal
      const sanitizedFilename = this.sanitizeFilename(filename);
      
      // Garantir que o diretório existe
      await this.ensureDirectoryExists();
      
      // Caminho completo do arquivo
      const filePath = path.join(this.saveDir, sanitizedFilename);
      
      // Converter base64 para buffer
      const buffer = Buffer.from(content, 'base64');
      
      // Salvar o arquivo (overwrite permitido)
      await fs.writeFile(filePath, buffer);
      
      return filePath;
    } catch (error) {
      throw new AttachmentSaveException(
        `Failed to save attachment "${filename}": ${error instanceof Error ? error.message : 'Unknown error'}`,
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * Sanitiza o nome do arquivo para evitar path traversal e caracteres problemáticos
   */
  private sanitizeFilename(filename: string): string {
    let sanitized = filename
      .replace(/[/\\]+/g, '_')          
      .replace(/[<>:"|?*]/g, '_')       
      .replace(/\.\.+/g, '_')           
      .replace(/^\.+/, '_')             
      .trim();

    if (!sanitized || sanitized === '.' || sanitized === '..' || sanitized === '_') {
      sanitized = 'attachment_' + Date.now();
    }

    if (sanitized.length > 255) {
      const extension = path.extname(sanitized);
      const basename = path.basename(sanitized, extension);
      sanitized = basename.substring(0, 255 - extension.length) + extension;
    }

    return sanitized;
  }

  /**
   * Garantir que o diretório de destino existe
   */
  private async ensureDirectoryExists(): Promise<void> {
    try {
      await fs.access(this.saveDir);
    } catch {
      try {
        await fs.mkdir(this.saveDir, { recursive: true });
      } catch (error) {
        throw new AttachmentSaveException(
          `Failed to create save directory "${this.saveDir}": ${error instanceof Error ? error.message : 'Unknown error'}`,
          error instanceof Error ? error : undefined
        );
      }
    }
  }
}
