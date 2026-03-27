import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { IAttachmentStorageStrategy } from '../interfaces/IAttachmentStorageStrategy';
import { NotDownloadPathException, AttachmentSaveException } from '../errors';
import * as EnvConfig from '../config/EnvConfig';

/**
 * Implementação de estratégia de storage usando S3
 */
export class S3StorageStrategy implements IAttachmentStorageStrategy {
  private s3Client: S3Client;
  private bucket: string;
  private prefix: string;

  constructor() {
    this.bucket = EnvConfig.getAttachmentBucket();
    this.prefix = EnvConfig.getAttachmentPrefix();
    
    this.s3Client = new S3Client({
      region: EnvConfig.getAwsRegion()
    });
  }

  /**
   * Valida se as configurações obrigatórias estão presentes
   * @returns true se válida
   * @throws NotDownloadPathException se ATTACHMENT_BUCKET não estiver definido
   */
  validateConfiguration(): boolean {
    if (!this.bucket) {
      throw new NotDownloadPathException(
        'ATTACHMENT_BUCKET environment variable is required for S3 storage strategy'
      );
    }
    return true;
  }

  /**
   * Salva attachment no S3
   * @param filename Nome do arquivo
   * @param content Conteúdo em base64
   * @returns URI S3 do objeto salvo
   */
  async save(filename: string, content: string): Promise<string> {
    try {
      const sanitizedFilename = this.sanitizeFilename(filename);
      const key = this.prefix ? `${this.prefix}/${sanitizedFilename}` : sanitizedFilename;
      
      const buffer = Buffer.from(content, 'base64');
      
      const command = new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: buffer,
        ContentType: 'application/pdf'
      });

      await this.s3Client.send(command);
      
      return `s3://${this.bucket}/${key}`;
    } catch (error) {
      throw new AttachmentSaveException(
        `Failed to save attachment "${filename}" to S3: ${error instanceof Error ? error.message : 'Unknown error'}`,
        error instanceof Error ? error : undefined
      );
    }
  }

  /**
   * Sanitiza nome do arquivo para S3
   */
  private sanitizeFilename(filename: string): string {
    return filename
      .replace(/[^a-zA-Z0-9._-]/g, '_')
      .replace(/_{2,}/g, '_')
      .replace(/^_+|_+$/g, '');
  }
}
