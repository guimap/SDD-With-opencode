import { S3Client, PutObjectCommand } from '@aws-sdk/client-s3';
import { IStorageStrategy, NotDownloadPathException } from '../interfaces/IStorageStrategy';

/**
 * Implementação de estratégia de storage usando S3
 * Salva attachments no S3 usando bucket e prefixo configurados
 * Confia no versionamento do bucket para overwrite
 */
export class S3StorageStrategy implements IStorageStrategy {
  private s3Client: S3Client;
  private bucket: string;
  private prefix: string;

  constructor() {
    this.validateConfig();
    this.bucket = process.env.ATTACHMENT_BUCKET!;
    this.prefix = process.env.ATTACHMENT_PREFIX || '';
    
    // Configurar cliente S3 com região padrão
    this.s3Client = new S3Client({
      region: process.env.AWS_REGION || 'us-east-1'
    });
  }

  /**
   * Valida se as configurações obrigatórias estão presentes
   * @throws NotDownloadPathException se ATTACHMENT_BUCKET não estiver definido
   */
  validateConfig(): void {
    if (!process.env.ATTACHMENT_BUCKET) {
      throw new NotDownloadPathException(
        'ATTACHMENT_BUCKET environment variable is required for S3 storage strategy'
      );
    }
  }

  /**
   * Salva um attachment no S3
   * @param fileContent Conteúdo do arquivo em base64
   * @param filename Nome original do arquivo
   * @returns Promise com a chave S3 onde o arquivo foi salvo
   */
  async save(fileContent: string, filename: string): Promise<string> {
    try {
      // Sanitizar o nome do arquivo para evitar path traversal
      const sanitizedFilename = this.sanitizeFilename(filename);
      
      // Construir a chave S3 com prefixo (se configurado)
      const s3Key = this.prefix ? `${this.prefix}/${sanitizedFilename}` : sanitizedFilename;
      
      // Converter base64 para buffer
      const buffer = Buffer.from(fileContent, 'base64');
      
      // Preparar comando PUT
      const putCommand = new PutObjectCommand({
        Bucket: this.bucket,
        Key: s3Key,
        Body: buffer,
        ContentType: 'application/pdf',
        ServerSideEncryption: 'AES256'
      });
      
      // Enviar arquivo para S3
      await this.s3Client.send(putCommand);
      
      return s3Key;
    } catch (error) {
      throw new Error(`Failed to save attachment to S3: ${error instanceof Error ? error.message : 'Unknown error'}`);
    }
  }

  /**
   * Sanitiza o nome do arquivo para prevenir path traversal e caracteres inválidos
   * @param filename Nome original do arquivo
   * @returns Nome sanitizado
   */
  private sanitizeFilename(filename: string): string {
    // Remover path traversal (../, ..\, etc)
    let sanitized = filename.replace(/\.\.[/\\]/g, '');
    
    // Manter apenas caracteres alfanuméricos, pontos, hífens e underscores
    sanitized = sanitized.replace(/[^a-zA-Z0-9.\-_]/g, '_');
    
    // Garantir que não comece com ponto ou hífen
    sanitized = sanitized.replace(/^[.\-]+/, '');
    
    // Limitar tamanho do nome
    if (sanitized.length > 100) {
      const extension = sanitized.substring(sanitized.lastIndexOf('.'));
      sanitized = sanitized.substring(0, 100 - extension.length) + extension;
    }
    
    // Fallback se nome ficar vazio
    if (!sanitized || sanitized === '') {
      const timestamp = Date.now();
      sanitized = `attachment_${timestamp}.pdf`;
    }
    
    return sanitized;
  }
}