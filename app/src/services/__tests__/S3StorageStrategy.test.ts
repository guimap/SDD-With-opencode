import { S3StorageStrategy } from '../../services/S3StorageStrategy';
import { NotDownloadPathException } from '../../interfaces/IStorageStrategy';

describe('S3StorageStrategy', () => {
  const originalEnv = process.env;
  
  beforeEach(() => {
    // Reset environment
    process.env = { ...originalEnv };
    delete process.env.ATTACHMENT_BUCKET;
    delete process.env.ATTACHMENT_PREFIX;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe('constructor', () => {
    it('should throw NotDownloadPathException when ATTACHMENT_BUCKET is not configured', () => {
      expect(() => {
        new S3StorageStrategy();
      }).toThrow(NotDownloadPathException);
      
      expect(() => {
        new S3StorageStrategy();
      }).toThrow('ATTACHMENT_BUCKET não está configurado para storage S3');
    });

    it('should not throw when ATTACHMENT_BUCKET is configured', () => {
      process.env.ATTACHMENT_BUCKET = 'test-bucket';
      
      expect(() => {
        new S3StorageStrategy();
      }).not.toThrow();
    });

    it('should work with optional ATTACHMENT_PREFIX', () => {
      process.env.ATTACHMENT_BUCKET = 'test-bucket';
      process.env.ATTACHMENT_PREFIX = 'emails/attachments';
      
      expect(() => {
        new S3StorageStrategy();
      }).not.toThrow();
    });
  });

  describe('save', () => {
    beforeEach(() => {
      process.env.ATTACHMENT_BUCKET = 'test-bucket';
    });

    it('should return S3 URI without prefix', async () => {
      const strategy = new S3StorageStrategy();
      const base64Data = 'dGVzdCBkYXRh'; // "test data" in base64
      const filename = 'test.pdf';
      
      const result = await strategy.save(base64Data, filename);
      
      expect(result).toBe('s3://test-bucket/test.pdf');
    });

    it('should include prefix in S3 URI when configured', async () => {
      process.env.ATTACHMENT_PREFIX = 'emails/attachments';
      
      const strategy = new S3StorageStrategy();
      const result = await strategy.save('dGVzdA==', 'test.pdf');
      
      expect(result).toBe('s3://test-bucket/emails/attachments/test.pdf');
    });

    it('should sanitize filename for S3', async () => {
      const strategy = new S3StorageStrategy();
      const filename = 'file with spaces & <chars>.pdf';
      
      const result = await strategy.save('dGVzdA==', filename);
      
      expect(result).toBe('s3://test-bucket/file_with_spaces____chars_.pdf');
    });

    it('should handle overwrite parameter gracefully (ignored for S3)', async () => {
      const strategy = new S3StorageStrategy();
      
      const result1 = await strategy.save('dGVzdA==', 'test.pdf', true);
      const result2 = await strategy.save('dGVzdA==', 'test.pdf', false);
      
      expect(result1).toBe('s3://test-bucket/test.pdf');
      expect(result2).toBe('s3://test-bucket/test.pdf');
    });

    it('should simulate delay for realistic behavior', async () => {
      const strategy = new S3StorageStrategy();
      const startTime = Date.now();
      
      await strategy.save('dGVzdA==', 'test.pdf');
      
      const elapsed = Date.now() - startTime;
      expect(elapsed).toBeGreaterThanOrEqual(90); // Allow for some variance in timing
    });
  });

  describe('sanitizeFilename', () => {
    it('should sanitize filename appropriately for S3', () => {
      process.env.ATTACHMENT_BUCKET = 'test-bucket';
      const strategy = new S3StorageStrategy();
      
      // Use reflection to access private method for testing
      const sanitize = (strategy as any).sanitizeFilename.bind(strategy);
      
      expect(sanitize('file with spaces.pdf')).toBe('file_with_spaces.pdf');
      expect(sanitize('file<>:"|?*.pdf')).toBe('file_______.pdf');
      expect(sanitize('/leading/slash.pdf')).toBe('leading/slash.pdf');
      expect(sanitize('trailing/slash/')).toBe('trailing/slash');
    });
  });
});