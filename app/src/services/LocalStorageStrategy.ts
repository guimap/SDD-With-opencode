import * as fs from 'fs/promises';
import * as path from 'path';
import { IStorageStrategy, NotDownloadPathException } from '../interfaces/IStorageStrategy';

/**
 * Estratégia de storage local para attachments
 * 
 * Salva arquivos no sistema de arquivos local usando ATTACHMENT_SAVE_DIR.
 * Implementa sanitização de filename para evitar path traversal.
 */
export class LocalStorageStrategy implements IStorageStrategy {
  private readonly saveDir: string;

  constructor() {
    this.saveDir = process.env.ATTACHMENT_SAVE_DIR || '';
    this.validateConfiguration();
  }

  /**
   * Valida se ATTACHMENT_SAVE_DIR está configurado
   */
  validateConfiguration(): void {
    if (!this.saveDir) {
      throw new NotDownloadPathException(
        'ATTACHMENT_SAVE_DIR não está configurado para storage local'
      );
    }
  }

  /**
   * Salva attachment no diretório local configurado
   * 
   * @param base64Data - Dados do arquivo em base64
   * @param filename - Nome original do arquivo
   * @param overwrite - Permite sobrescrita (default: true)
   * @returns Caminho completo onde arquivo foi salvo
   */
  async save(base64Data: string, filename: string, overwrite: boolean = true): Promise<string> {
    try {
      // Sanitizar filename para evitar path traversal
      const sanitizedFilename = this.sanitizeFilename(filename);
      
      // Caminho completo do arquivo
      const fullPath = path.join(this.saveDir, sanitizedFilename);
      
      // Verificar se diretório existe, criar se necessário
      await this.ensureDirectoryExists(this.saveDir);
      
      // Verificar se arquivo já existe e overwrite está desabilitado
      if (!overwrite) {
        try {
          await fs.access(fullPath);
          throw new Error(`Arquivo ${sanitizedFilename} já existe e overwrite está desabilitado`);
        } catch (error) {
          // Se arquivo não existe, continua
          if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
            throw error;
          }
        }
      }
      
      // Converter base64 para buffer
      const buffer = Buffer.from(base64Data, 'base64');
      
      // Salvar arquivo
      await fs.writeFile(fullPath, buffer);
      
      return fullPath;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      throw new Error(`Falha ao salvar attachment localmente: ${errorMessage}`);
    }
  }

  /**
   * Sanitiza filename removendo caracteres perigosos
   * 
   * @param filename - Nome original do arquivo
   * @returns Filename sanitizado
   */
  private sanitizeFilename(filename: string): string {
    // Remove caracteres perigosos e path traversal
    return filename
      .replace(/[<>:"|?*]/g, '_')  // Caracteres inválidos no Windows
      .replace(/\.\./g, '__')      // Path traversal duplo ponto
      .replace(/\//g, '_')         // Separadores de path
      .replace(/\\/g, '_')         // Separadores de path Windows
      .replace(/^\./, '_')         // Arquivos ocultos
      .trim();
  }

  /**
   * Garante que o diretório existe
   * 
   * @param dirPath - Caminho do diretório
   */
  private async ensureDirectoryExists(dirPath: string): Promise<void> {
    try {
      await fs.access(dirPath);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
        await fs.mkdir(dirPath, { recursive: true });
      } else {
        throw error;
      }
    }
  }
}