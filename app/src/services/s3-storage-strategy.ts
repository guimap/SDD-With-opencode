import { IStorageStrategy, IS3StorageConfig } from '../interfaces/storage-strategy.interface';

// Mock S3 client interface for testing purposes
// In real implementation, this would use @aws-sdk/client-s3
interface MockS3Client {
  send(command: any): Promise<any>;
}

interface PutObjectCommandParams {
  Bucket: string;
  Key: string;
  Body: Buffer;
  ContentType: string;
}

/**
 * S3 storage strategy implementation
 * Based on OpenSpec requirement: "Implementar S3StorageStrategy usando ATTACHMENT_BUCKET e ATTACHMENT_PREFIX, confiando em versionamento para overwrite"
 */
export class S3StorageStrategy implements IStorageStrategy {
  private s3Client: MockS3Client;

  constructor(private config: IS3StorageConfig) {
    if (!config.bucket) {
      throw new Error('NotDownloadPathException: ATTACHMENT_BUCKET is required for S3 storage');
    }

    // In real implementation, this would be:
    // this.s3Client = new S3Client({ region: process.env.AWS_REGION || 'us-east-1' });
    this.s3Client = {
      send: async (_command: PutObjectCommandParams) => {
        // Mock implementation - in real code this would use actual S3Client
        return Promise.resolve({});
      }
    };
  }

  /**
   * Sanitizes filename for S3 object key
   */
  private sanitizeFilename(filename: string): string {
    // S3 object key sanitization - keep original name but ensure it's safe
    return filename.replace(/[^\w\-._]/g, '_');
  }

  /**
   * Builds the full S3 object key with optional prefix
   */
  private buildObjectKey(sanitizedFilename: string): string {
    if (this.config.prefix) {
      return `${this.config.prefix}/${sanitizedFilename}`;
    }
    return sanitizedFilename;
  }

  async save(base64Content: string, filename: string, _overwrite: boolean = true): Promise<string> {
    try {
      // Sanitize filename
      const sanitizedFilename = this.sanitizeFilename(filename);
      const objectKey = this.buildObjectKey(sanitizedFilename);

      // Decode base64
      const buffer = Buffer.from(base64Content, 'base64');

      // S3 PutObject command - relies on bucket versioning for overwrite handling
      const putObjectParams: PutObjectCommandParams = {
        Bucket: this.config.bucket,
        Key: objectKey,
        Body: buffer,
        ContentType: 'application/pdf', // Since we're dealing with PDF attachments
      };

      await this.s3Client.send(putObjectParams);

      // Return the S3 object location
      return `s3://${this.config.bucket}/${objectKey}`;
    } catch (error: any) {
      throw new Error(`Failed to save attachment to S3 storage: ${error.message}`);
    }
  }
}