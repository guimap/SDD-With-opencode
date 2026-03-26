import { S3StorageStrategy } from '../S3StorageStrategy';
import { NotDownloadPathException } from '../../interfaces/IStorageStrategy';
import { S3Client } from '@aws-sdk/client-s3';

// Mock AWS SDK
jest.mock('@aws-sdk/client-s3');
const mockSend = jest.fn();

describe('S3StorageStrategy', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    // Mock S3Client constructor and send method
    (S3Client as jest.MockedClass<typeof S3Client>).mockImplementation(() => ({
      send: mockSend,
    } as any));
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe('validateConfig', () => {
    it('should throw NotDownloadPathException when ATTACHMENT_BUCKET is not set', () => {
      process.env = { ...originalEnv };
      delete process.env.ATTACHMENT_BUCKET;

      expect(() => new S3StorageStrategy()).toThrow(NotDownloadPathException);
      expect(() => new S3StorageStrategy()).toThrow(
        'ATTACHMENT_BUCKET environment variable is required for S3 storage strategy'
      );
    });

    it('should not throw when ATTACHMENT_BUCKET is set', () => {
      process.env = {
        ...originalEnv,
        ATTACHMENT_BUCKET: 'test-bucket'
      };

      expect(() => new S3StorageStrategy()).not.toThrow();
    });

    it('should work with optional ATTACHMENT_PREFIX', () => {
      process.env = {
        ...originalEnv,
        ATTACHMENT_BUCKET: 'test-bucket',
        ATTACHMENT_PREFIX: 'documents'
      };

      expect(() => new S3StorageStrategy()).not.toThrow();
    });
  });

  describe('save', () => {
    let strategy: S3StorageStrategy;

    beforeEach(() => {
      process.env = {
        ...originalEnv,
        ATTACHMENT_BUCKET: 'test-bucket',
        ATTACHMENT_PREFIX: 'attachments'
      };
      strategy = new S3StorageStrategy();
    });

    it('should save file successfully with prefix', async () => {
      const fileContent = Buffer.from('PDF content').toString('base64');
      const filename = 'document.pdf';
      
      mockSend.mockResolvedValueOnce({});

      const result = await strategy.save(fileContent, filename);

      expect(result).toBe('attachments/document.pdf');
      expect(mockSend).toHaveBeenCalledTimes(1);
    });

    it('should save file successfully without prefix', async () => {
      process.env = {
        ...originalEnv,
        ATTACHMENT_BUCKET: 'test-bucket'
        // No ATTACHMENT_PREFIX
      };
      strategy = new S3StorageStrategy();
      
      const fileContent = Buffer.from('PDF content').toString('base64');
      const filename = 'document.pdf';
      
      mockSend.mockResolvedValueOnce({});

      const result = await strategy.save(fileContent, filename);

      expect(result).toBe('document.pdf');
      expect(mockSend).toHaveBeenCalledTimes(1);
    });

    it('should sanitize filename to prevent path traversal', async () => {
      const fileContent = Buffer.from('PDF content').toString('base64');
      const filename = '../../../etc/passwd.pdf';
      
      mockSend.mockResolvedValueOnce({});

      const result = await strategy.save(fileContent, filename);

      expect(result).toBe('attachments/etc_passwd.pdf');
      expect(mockSend).toHaveBeenCalledTimes(1);
    });

    it('should sanitize filename with special characters', async () => {
      const fileContent = Buffer.from('PDF content').toString('base64');
      const filename = 'doc with spaces & symbols!@#.pdf';
      
      mockSend.mockResolvedValueOnce({});

      const result = await strategy.save(fileContent, filename);

      expect(result).toBe('attachments/doc_with_spaces___symbols___.pdf');
      expect(mockSend).toHaveBeenCalledTimes(1);
    });

    it('should handle long filenames', async () => {
      const fileContent = Buffer.from('PDF content').toString('base64');
      const longName = 'a'.repeat(150);
      const filename = `${longName}.pdf`;
      
      mockSend.mockResolvedValueOnce({});

      const result = await strategy.save(fileContent, filename);

      expect(result.length).toBeLessThanOrEqual('attachments/'.length + 100);
      expect(result).toMatch(/\.pdf$/);
      expect(mockSend).toHaveBeenCalledTimes(1);
    });

    it('should generate fallback filename for empty names', async () => {
      const fileContent = Buffer.from('PDF content').toString('base64');
      const filename = '';
      
      mockSend.mockResolvedValueOnce({});

      const result = await strategy.save(fileContent, filename);

      expect(result).toMatch(/attachments\/attachment_\d+\.pdf/);
      expect(mockSend).toHaveBeenCalledTimes(1);
    });

    it('should throw error when S3 operation fails', async () => {
      const fileContent = Buffer.from('PDF content').toString('base64');
      const filename = 'document.pdf';
      
      const s3Error = new Error('Access Denied');
      mockSend.mockRejectedValueOnce(s3Error);

      await expect(strategy.save(fileContent, filename)).rejects.toThrow(
        'Failed to save attachment to S3: Access Denied'
      );
    });
  });

  describe('filename sanitization', () => {
    let strategy: S3StorageStrategy;

    beforeEach(() => {
      process.env = {
        ...originalEnv,
        ATTACHMENT_BUCKET: 'test-bucket'
      };
      strategy = new S3StorageStrategy();
      mockSend.mockResolvedValue({});
    });

    it('should remove path traversal patterns', async () => {
      const result = await strategy.save('content', '../../../etc/passwd.pdf');
      expect(result).toBe('etc_passwd.pdf');
    });

    it('should replace special characters with underscores', async () => {
      const result = await strategy.save('content', 'file with spaces & symbols!@#.pdf');
      expect(result).toBe('file_with_spaces___symbols___.pdf');
    });

    it('should remove leading dots and hyphens', async () => {
      const result = await strategy.save('content', '...--hidden-file.pdf');
      expect(result).toBe('hidden-file.pdf');
    });

    it('should limit filename length while preserving extension', async () => {
      const longName = 'very_long_filename_'.repeat(10);
      const result = await strategy.save('content', `${longName}.pdf`);
      expect(result.length).toBeLessThanOrEqual(100);
      expect(result).toMatch(/\.pdf$/);
    });
  });

  describe('S3Client configuration', () => {
    it('should use configured AWS_REGION', () => {
      process.env = {
        ...originalEnv,
        ATTACHMENT_BUCKET: 'test-bucket',
        AWS_REGION: 'us-west-2'
      };

      new S3StorageStrategy();

      expect(S3Client).toHaveBeenCalledWith({
        region: 'us-west-2'
      });
    });

    it('should default to us-east-1 when AWS_REGION not set', () => {
      process.env = {
        ...originalEnv,
        ATTACHMENT_BUCKET: 'test-bucket'
      };

      new S3StorageStrategy();

      expect(S3Client).toHaveBeenCalledWith({
        region: 'us-east-1'
      });
    });
  });
});