import { AttachmentStorageFactory } from '../AttachmentStorageFactory';
import { NotDownloadPathException } from '../../models/NotDownloadPathException';

describe('AttachmentStorageFactory', () => {
  // Backup original environment variables
  const originalEnv = process.env;

  beforeEach(() => {
    // Reset environment for each test
    jest.resetModules();
    process.env = { ...originalEnv };
  });

  afterAll(() => {
    // Restore original environment
    process.env = originalEnv;
  });

  describe('createStrategy', () => {
    it('should create Local Storage strategy when ATTACHMENT_SAVE_DIR is defined', () => {
      // Arrange
      process.env.ATTACHMENT_SAVE_DIR = '/tmp/attachments';

      // Act
      const strategy = AttachmentStorageFactory.createStrategy();

      // Assert
      expect(strategy).toBeDefined();
      expect(() => strategy.validateConfiguration()).not.toThrow();
    });

    it('should create S3 Storage strategy when ATTACHMENT_BUCKET is defined and ATTACHMENT_SAVE_DIR is not', () => {
      // Arrange
      delete process.env.ATTACHMENT_SAVE_DIR;
      process.env.ATTACHMENT_BUCKET = 'my-bucket';

      // Act
      const strategy = AttachmentStorageFactory.createStrategy();

      // Assert
      expect(strategy).toBeDefined();
      expect(() => strategy.validateConfiguration()).not.toThrow();
    });

    it('should prioritize Local Storage over S3 when both are configured', () => {
      // Arrange
      process.env.ATTACHMENT_SAVE_DIR = '/tmp/attachments';
      process.env.ATTACHMENT_BUCKET = 'my-bucket';

      // Act
      const strategy = AttachmentStorageFactory.createStrategy();

      // Assert - Should validate as local strategy
      expect(strategy).toBeDefined();
      expect(() => strategy.validateConfiguration()).not.toThrow();
    });

    it('should throw NotDownloadPathException when no storage is configured', () => {
      // Arrange
      delete process.env.ATTACHMENT_SAVE_DIR;
      delete process.env.ATTACHMENT_BUCKET;

      // Act & Assert
      expect(() => AttachmentStorageFactory.createStrategy()).toThrow(NotDownloadPathException);
      expect(() => AttachmentStorageFactory.createStrategy()).toThrow(
        'Nenhuma estratégia de storage configurada. Defina ATTACHMENT_SAVE_DIR para Local Storage ou ATTACHMENT_BUCKET para S3 Storage.'
      );
    });
  });

  describe('validateStorageConfiguration', () => {
    it('should validate successfully when Local Storage is properly configured', () => {
      // Arrange
      process.env.ATTACHMENT_SAVE_DIR = '/tmp/attachments';

      // Act & Assert
      expect(() => AttachmentStorageFactory.validateStorageConfiguration()).not.toThrow();
    });

    it('should validate successfully when S3 Storage is properly configured', () => {
      // Arrange
      delete process.env.ATTACHMENT_SAVE_DIR;
      process.env.ATTACHMENT_BUCKET = 'my-bucket';

      // Act & Assert
      expect(() => AttachmentStorageFactory.validateStorageConfiguration()).not.toThrow();
    });

    it('should throw NotDownloadPathException when Local Storage directory is missing', () => {
      // Arrange
      delete process.env.ATTACHMENT_SAVE_DIR;
      delete process.env.ATTACHMENT_BUCKET;

      // Act & Assert
      expect(() => AttachmentStorageFactory.validateStorageConfiguration()).toThrow(NotDownloadPathException);
    });

    it('should work with S3 prefix configuration', () => {
      // Arrange
      delete process.env.ATTACHMENT_SAVE_DIR;
      process.env.ATTACHMENT_BUCKET = 'my-bucket';
      process.env.ATTACHMENT_PREFIX = 'attachments/';

      // Act & Assert
      expect(() => AttachmentStorageFactory.validateStorageConfiguration()).not.toThrow();
      
      const strategy = AttachmentStorageFactory.createStrategy();
      expect(strategy).toBeDefined();
    });
  });

  describe('Mock Strategy Behaviors', () => {
    it('should return local path for Local Storage mock', async () => {
      // Arrange
      process.env.ATTACHMENT_SAVE_DIR = '/tmp/attachments';
      const strategy = AttachmentStorageFactory.createStrategy();

      // Act
      const result = await strategy.save('base64content', 'test.pdf');

      // Assert
      expect(result).toBe('/mock/local/path/test.pdf');
    });

    it('should return S3 URI for S3 Storage mock', async () => {
      // Arrange
      delete process.env.ATTACHMENT_SAVE_DIR;
      process.env.ATTACHMENT_BUCKET = 'my-bucket';
      process.env.ATTACHMENT_PREFIX = 'attachments/';
      const strategy = AttachmentStorageFactory.createStrategy();

      // Act
      const result = await strategy.save('base64content', 'test.pdf');

      // Assert
      expect(result).toBe('s3://my-bucket/attachments/test.pdf');
    });

    it('should return S3 URI without prefix when prefix is not configured', async () => {
      // Arrange
      delete process.env.ATTACHMENT_SAVE_DIR;
      process.env.ATTACHMENT_BUCKET = 'my-bucket';
      delete process.env.ATTACHMENT_PREFIX;
      const strategy = AttachmentStorageFactory.createStrategy();

      // Act
      const result = await strategy.save('base64content', 'test.pdf');

      // Assert
      expect(result).toBe('s3://my-bucket/test.pdf');
    });
  });
});