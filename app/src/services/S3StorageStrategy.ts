import { IStorageStrategy, NotDownloadPathException } from '../interfaces/IStorageStrategy';

/**
 * Estratégia de storage S3 para attachments
 * 
 * Salva arquivos no Amazon S3 usando ATTACHMENT_BUCKET e ATTACHMENT_PREFIX.
 * Confia no versionamento do bucket para lidar com overwrites.
 */
export class S3StorageStrategy implements IStorageStrategy {
  private readonly bucket: string;
  private readonly prefix: string;

  constructor() {
    this.bucket = process.env.ATTACHMENT_BUCKET || '';
    this.prefix = process.env.ATTACHMENT_PREFIX || '';
    this.validateConfiguration();
  }

  /**
   * Valida se ATTACHMENT_BUCKET está configurado
   */
  validateConfiguration(): void {
    if (!this.bucket) {
      throw new NotDownloadPathException(
        'ATTACHMENT_BUCKET não está configurado para storage S3'
      );
    }
  }

  /**
   * Salva attachment no bucket S3 configurado
   * 
   * @param _base64Data - Dados do arquivo em base64 (será usado na implementação real)
   * @param filename - Nome original do arquivo
   * @param _overwrite - Ignorado para S3 (versionamento lida com overwrites)
   * @returns S3 URI onde arquivo foi salvo
   */
  async save(_base64Data: string, filename: string, _overwrite?: boolean): Promise<string> {
    try {
      // Sanitizar filename para uso em S3
      const sanitizedFilename = this.sanitizeFilename(filename);
      
      // Construir chave S3 com prefixo opcional
      const s3Key = this.prefix 
        ? `${this.prefix}/${sanitizedFilename}`
        : sanitizedFilename;
      
      // Simular upload para S3 (implementação real necessitaria AWS SDK)
      // Por enquanto, apenas validamos e retornamos URI simulado
      const s3Uri = `s3://${this.bucket}/${s3Key}`;
      
      // Em implementação real, seria algo como:
      // const s3Client = new S3Client({ region: process.env.AWS_REGION });
      // const buffer = Buffer.from(base64Data, 'base64');
      // await s3Client.send(new PutObjectCommand({
      //   Bucket: this.bucket,
      //   Key: s3Key,
      //   Body: buffer,
      //   ContentType: 'application/pdf'
      // }));
      
      // Por ora, simular delay de rede
      await new Promise(resolve => setTimeout(resolve, 100));
      
      return s3Uri;
    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      throw new Error(`Falha ao salvar attachment no S3: ${errorMessage}`);
    }
  }

  /**
   * Sanitiza filename para uso como chave S3
   * 
   * @param filename - Nome original do arquivo
   * @returns Filename sanitizado para S3
   */
  private sanitizeFilename(filename: string): string {
    // S3 tem regras mais relaxadas que filesystem local
    return filename
      .replace(/[<>:"|?*]/g, '_')  // Caracteres problemáticos
      .replace(/&/g, '_')          // Caractere de escape
      .replace(/\s+/g, '_')        // Espaços para underscore
      .replace(/^\/|\/$/g, '')     // Remover barras no início/fim
      .trim();
  }
}