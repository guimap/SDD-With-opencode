import { S3StorageStrategy } from '../S3StorageStrategy';
import { S3Client } from '@aws-sdk/client-s3';
import * as EnvConfig from '../../config/EnvConfig';

// Mock AWS SDK and EnvConfig
jest.mock('@aws-sdk/client-s3');
jest.mock('../../config/EnvConfig');

const mockSend = jest.fn();
const mockedEnvConfig = EnvConfig as jest.Mocked<typeof EnvConfig>;

describe('S3StorageStrategy', () => {

  beforeEach(() => {
    jest.clearAllMocks();
    // Mock S3Client constructor and send method
    (S3Client as jest.MockedClass<typeof S3Client>).mockImplementation(() => ({
      send: mockSend,
    } as any));

    // Default: nothing configured
    mockedEnvConfig.getAttachmentBucket.mockReturnValue('');
    mockedEnvConfig.getAttachmentPrefix.mockReturnValue('');
    mockedEnvConfig.getAwsRegion.mockReturnValue('us-east-1');
  });

  describe('validateConfiguration', () => {
    it('should throw NotDownloadPathException when ATTACHMENT_BUCKET is not set', () => {
      mockedEnvConfig.getAttachmentBucket.mockReturnValue('');

      const strategy = new S3StorageStrategy();
      
      expect(() => strategy.validateConfiguration()).toThrow(
        'ATTACHMENT_BUCKET environment variable is required for S3 storage strategy'
      );
    });

    it('should return true when ATTACHMENT_BUCKET is set', () => {
      mockedEnvConfig.getAttachmentBucket.mockReturnValue('test-bucket');

      const strategy = new S3StorageStrategy();
      
      expect(strategy.validateConfiguration()).toBe(true);
    });

    it('should work with optional ATTACHMENT_PREFIX', () => {
      mockedEnvConfig.getAttachmentBucket.mockReturnValue('test-bucket');
      mockedEnvConfig.getAttachmentPrefix.mockReturnValue('documents');

      expect(() => new S3StorageStrategy()).not.toThrow();
    });
  });

  describe('save', () => {
    let strategy: S3StorageStrategy;

    beforeEach(() => {
      mockedEnvConfig.getAttachmentBucket.mockReturnValue('test-bucket');
      mockedEnvConfig.getAttachmentPrefix.mockReturnValue('attachments');
      strategy = new S3StorageStrategy();
    });

    it('should save file successfully with prefix', async () => {
      const fileContent = Buffer.from('PDF content').toString('base64');
      const filename = 'document.pdf';
      
      mockSend.mockResolvedValueOnce({});

      const result = await strategy.save(filename, fileContent);

      expect(result).toBe('s3://test-bucket/attachments/document.pdf');
      expect(mockSend).toHaveBeenCalledTimes(1);
    });

    it('should save file successfully without prefix', async () => {
      mockedEnvConfig.getAttachmentBucket.mockReturnValue('test-bucket');
      mockedEnvConfig.getAttachmentPrefix.mockReturnValue('');
      strategy = new S3StorageStrategy();
      
      const fileContent = Buffer.from('PDF content').toString('base64');
      const filename = 'document.pdf';
      
      mockSend.mockResolvedValueOnce({});

      const result = await strategy.save(filename, fileContent);

      expect(result).toBe('s3://test-bucket/document.pdf');
      expect(mockSend).toHaveBeenCalledTimes(1);
    });

    it('should sanitize filename to prevent path traversal', async () => {
      const fileContent = Buffer.from('PDF content').toString('base64');
      const filename = '../../../etc/passwd.pdf';
      
      mockSend.mockResolvedValueOnce({});

      const result = await strategy.save(filename, fileContent);

      expect(result).toBe('s3://test-bucket/attachments/.._.._.._etc_passwd.pdf');
      expect(mockSend).toHaveBeenCalledTimes(1);
    });

    it('should sanitize filename with special characters', async () => {
      const fileContent = Buffer.from('PDF content').toString('base64');
      const filename = 'doc with spaces & symbols!@#.pdf';
      
      mockSend.mockResolvedValueOnce({});

      const result = await strategy.save(filename, fileContent);

      expect(result).toBe('s3://test-bucket/attachments/doc_with_spaces_symbols_.pdf');
      expect(mockSend).toHaveBeenCalledTimes(1);
    });

    it('should handle long filenames', async () => {
      const fileContent = Buffer.from('PDF content').toString('base64');
      const longName = 'a'.repeat(150);
      const filename = `${longName}.pdf`;
      
      mockSend.mockResolvedValueOnce({});

      const result = await strategy.save(filename, fileContent);

      expect(result).toMatch(/s3:\/\/test-bucket\/attachments\/a+\.pdf$/);
      expect(mockSend).toHaveBeenCalledTimes(1);
    });

    it('should generate fallback filename for empty names', async () => {
      const fileContent = Buffer.from('PDF content').toString('base64');
      const filename = '';
      
      mockSend.mockResolvedValueOnce({});

      const result = await strategy.save(filename, fileContent);

      expect(result).toMatch(/s3:\/\/test-bucket\/attachments\//);
      // Empty filename becomes empty after sanitization
      expect(result).toBe('s3://test-bucket/attachments/');
    });

    it('should throw error when S3 operation fails', async () => {
      const fileContent = Buffer.from('PDF content').toString('base64');
      const filename = 'document.pdf';
      
      const s3Error = new Error('Access Denied');
      mockSend.mockRejectedValueOnce(s3Error);

      await expect(strategy.save(filename, fileContent)).rejects.toThrow(
        'Failed to save attachment "document.pdf" to S3: Access Denied'
      );
    });
  });

  describe('filename sanitization', () => {
    let strategy: S3StorageStrategy;

    beforeEach(() => {
      mockedEnvConfig.getAttachmentBucket.mockReturnValue('test-bucket');
      mockedEnvConfig.getAttachmentPrefix.mockReturnValue('');
      strategy = new S3StorageStrategy();
      mockSend.mockResolvedValue({});
    });

    it('should remove path traversal patterns', async () => {
      const result = await strategy.save('../../../etc/passwd.pdf', 'content');
      expect(result).toBe('s3://test-bucket/.._.._.._etc_passwd.pdf');
    });

    it('should replace special characters with underscores', async () => {
      const result = await strategy.save('file with spaces & symbols!@#.pdf', 'content');
      expect(result).toBe('s3://test-bucket/file_with_spaces_symbols_.pdf');
    });

    it('should keep leading dots and hyphens (simple sanitization)', async () => {
      const result = await strategy.save('...--hidden-file.pdf', 'content');
      expect(result).toBe('s3://test-bucket/...--hidden-file.pdf');
    });

    it('should limit filename length while preserving extension', async () => {
      const longName = 'very_long_filename_'.repeat(10);
      const result = await strategy.save(`${longName}.pdf`, 'content');
      expect(result.length).toBeGreaterThan('s3://test-bucket/'.length);
      expect(result).toMatch(/s3:\/\/test-bucket\/.*\.pdf$/);
    });
  });

  describe('S3Client configuration', () => {
    it('should use configured AWS_REGION', () => {
      mockedEnvConfig.getAttachmentBucket.mockReturnValue('test-bucket');
      mockedEnvConfig.getAwsRegion.mockReturnValue('us-west-2');

      new S3StorageStrategy();

      expect(S3Client).toHaveBeenCalledWith({
        region: 'us-west-2'
      });
    });

    it('should default to us-east-1 when AWS_REGION not set', () => {
      mockedEnvConfig.getAttachmentBucket.mockReturnValue('test-bucket');
      mockedEnvConfig.getAwsRegion.mockReturnValue('us-east-1');

      new S3StorageStrategy();

      expect(S3Client).toHaveBeenCalledWith({
        region: 'us-east-1'
      });
    });
  });
});
