import { S3StorageStrategy } from '../../app/src/services/s3-storage-strategy';
import { IS3StorageConfig } from '../../app/src/interfaces/storage-strategy.interface';

// Mock the S3 client send method
const mockSend = jest.fn();

// Mock S3StorageStrategy to spy on the send method
jest.mock('../../app/src/services/s3-storage-strategy', () => {
  const actual = jest.requireActual('../../app/src/services/s3-storage-strategy');
  return {
    ...actual,
    S3StorageStrategy: class extends actual.S3StorageStrategy {
      constructor(config: any) {
        super(config);
        // Override the s3Client.send method with our mock
        (this as any).s3Client = { send: mockSend };
      }
    }
  };
});

describe('S3StorageStrategy', () => {
  let strategy: S3StorageStrategy;
  let mockConfig: IS3StorageConfig;
  let testBase64: string;
  let testBuffer: Buffer;
  let originalEnv: NodeJS.ProcessEnv;

  beforeEach(() => {
    originalEnv = { ...process.env };
    jest.clearAllMocks();
    mockConfig = { bucket: 'test-bucket', prefix: 'attachments' };
    
    // Test PDF content (minimal PDF header)
    testBuffer = Buffer.from('%PDF-1.4\n1 0 obj\n<<\n/Type /Pages\n>>\nendobj\n');
    testBase64 = testBuffer.toString('base64');
    
    // Reset environment
    delete process.env.AWS_REGION;
  });

  afterEach(() => {
    // Restore original environment to prevent cross-suite pollution
    process.env = originalEnv;
  });

  describe('Constructor validation', () => {
    it('should throw NotDownloadPathException when bucket is missing', () => {
      expect(() => {
        new S3StorageStrategy({ bucket: '' });
      }).toThrow('NotDownloadPathException: ATTACHMENT_BUCKET is required for S3 storage');
    });

    it('should create strategy when bucket is provided', () => {
      expect(() => {
        new S3StorageStrategy({ bucket: 'valid-bucket' });
      }).not.toThrow();
    });
  });

  describe('Filename sanitization', () => {
    beforeEach(() => {
      strategy = new S3StorageStrategy(mockConfig);
      mockSend.mockResolvedValue({});
    });

    it('should sanitize filename with special characters', async () => {
      const specialFilename = 'test@file#with$special%chars!.pdf';
      
      await strategy.save(testBase64, specialFilename);
      
      // Verify the S3 client was called with sanitized filename in the key
      expect(mockSend).toHaveBeenCalledWith(expect.objectContaining({
        Key: 'attachments/test_file_with_special_chars_.pdf',
        Bucket: 'test-bucket',
        Body: testBuffer,
        ContentType: 'application/pdf'
      }));
    });

    it('should preserve valid filename characters', async () => {
      const validFilename = 'test-document_v1.2.pdf';
      
      await strategy.save(testBase64, validFilename);
      
      expect(mockSend).toHaveBeenCalledWith(expect.objectContaining({
        Key: 'attachments/test-document_v1.2.pdf'
      }));
    });
  });

  describe('Object key building', () => {
    it('should use prefix when provided', async () => {
      strategy = new S3StorageStrategy({ bucket: 'test-bucket', prefix: 'documents' });
      mockSend.mockResolvedValue({});
      
      await strategy.save(testBase64, 'test.pdf');
      
      expect(mockSend).toHaveBeenCalledWith(expect.objectContaining({
        Key: 'documents/test.pdf',
        Bucket: 'test-bucket'
      }));
    });

    it('should not use prefix when not provided', async () => {
      strategy = new S3StorageStrategy({ bucket: 'test-bucket' });
      mockSend.mockResolvedValue({});
      
      await strategy.save(testBase64, 'test.pdf');
      
      expect(mockSend).toHaveBeenCalledWith(expect.objectContaining({
        Key: 'test.pdf',
        Bucket: 'test-bucket'
      }));
    });

    it('should handle empty prefix as no prefix', async () => {
      strategy = new S3StorageStrategy({ bucket: 'test-bucket', prefix: '' });
      mockSend.mockResolvedValue({});
      
      await strategy.save(testBase64, 'test.pdf');
      
      expect(mockSend).toHaveBeenCalledWith(expect.objectContaining({
        Key: 'test.pdf'
      }));
    });
  });

  describe('Successful save operations', () => {
    beforeEach(() => {
      strategy = new S3StorageStrategy(mockConfig);
      mockSend.mockResolvedValue({});
    });

    it('should save file successfully to S3', async () => {
      const filename = 'test.pdf';
      const expectedLocation = 's3://test-bucket/attachments/test.pdf';
      
      const result = await strategy.save(testBase64, filename);
      
      expect(mockSend).toHaveBeenCalledTimes(1);
      expect(mockSend).toHaveBeenCalledWith({
        Bucket: mockConfig.bucket,
        Key: 'attachments/test.pdf',
        Body: testBuffer,
        ContentType: 'application/pdf'
      });
      expect(result).toBe(expectedLocation);
    });

    it('should handle overwrite parameter (S3 relies on versioning)', async () => {
      const filename = 'test.pdf';
      
      // S3 strategy ignores overwrite parameter since it relies on bucket versioning
      const result1 = await strategy.save(testBase64, filename, true);
      const result2 = await strategy.save(testBase64, filename, false);
      
      expect(result1).toBe(result2);
      expect(mockSend).toHaveBeenCalledTimes(2);
      
      // Both calls should have the same parameters
      const expectedCall = {
        Bucket: mockConfig.bucket,
        Key: 'attachments/test.pdf',
        Body: testBuffer,
        ContentType: 'application/pdf'
      };
      
      expect(mockSend).toHaveBeenNthCalledWith(1, expectedCall);
      expect(mockSend).toHaveBeenNthCalledWith(2, expectedCall);
    });

    it('should decode base64 content correctly', async () => {
      const filename = 'test.pdf';
      
      await strategy.save(testBase64, filename);
      
      const sentParams = mockSend.mock.calls[0][0];
      expect(sentParams.Body).toEqual(testBuffer);
    });

    it('should set correct content type for PDF', async () => {
      const filename = 'test.pdf';
      
      await strategy.save(testBase64, filename);
      
      expect(mockSend).toHaveBeenCalledWith(expect.objectContaining({
        ContentType: 'application/pdf'
      }));
    });
  });

  describe('Error handling', () => {
    beforeEach(() => {
      strategy = new S3StorageStrategy(mockConfig);
    });

    it('should handle S3 client send failure', async () => {
      const filename = 'test.pdf';
      const s3Error = new Error('Access denied');
      
      mockSend.mockRejectedValue(s3Error);
      
      await expect(strategy.save(testBase64, filename)).rejects.toThrow(
        'Failed to save attachment to S3 storage: Access denied'
      );
    });

    it('should handle network timeout errors', async () => {
      const filename = 'test.pdf';
      const networkError = new Error('Request timeout');
      
      mockSend.mockRejectedValue(networkError);
      
      await expect(strategy.save(testBase64, filename)).rejects.toThrow(
        'Failed to save attachment to S3 storage: Request timeout'
      );
    });

    it('should handle bucket not found errors', async () => {
      const filename = 'test.pdf';
      const bucketError = new Error('The specified bucket does not exist');
      
      mockSend.mockRejectedValue(bucketError);
      
      await expect(strategy.save(testBase64, filename)).rejects.toThrow(
        'Failed to save attachment to S3 storage: The specified bucket does not exist'
      );
    });

    it('should handle invalid base64 content gracefully', async () => {
      const filename = 'test.pdf';
      const invalidBase64 = 'invalid-base64-content!@#';
      
      mockSend.mockResolvedValue({});
      
      // The strategy should still try to save (base64 validation is not its responsibility)
      // Buffer.from will handle invalid base64 and create a buffer
      await expect(strategy.save(invalidBase64, filename)).resolves.toBeDefined();
      
      expect(mockSend).toHaveBeenCalledTimes(1);
    });
  });

  describe('S3 integration behavior', () => {
    beforeEach(() => {
      strategy = new S3StorageStrategy(mockConfig);
      mockSend.mockResolvedValue({});
    });

    it('should rely on S3 bucket versioning for overwrites', async () => {
      const filename = 'duplicate.pdf';
      
      // Save same file twice
      await strategy.save(testBase64, filename);
      await strategy.save(testBase64, filename);
      
      // Should make two separate calls to S3 (no local check for existing files)
      expect(mockSend).toHaveBeenCalledTimes(2);
    });

    it('should return S3 location in correct format', async () => {
      const filename = 'test.pdf';
      
      const result = await strategy.save(testBase64, filename);
      
      expect(result).toMatch(/^s3:\/\/test-bucket\/attachments\/test\.pdf$/);
    });
  });
});