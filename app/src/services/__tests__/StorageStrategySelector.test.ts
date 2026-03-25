import { StorageStrategySelector, StorageType } from '../../services/StorageStrategySelector';
import { LocalStorageStrategy } from '../../services/LocalStorageStrategy';
import { S3StorageStrategy } from '../../services/S3StorageStrategy';
import { NotDownloadPathException } from '../../interfaces/IStorageStrategy';

describe('StorageStrategySelector', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    // Reset environment
    process.env = { ...originalEnv };
    delete process.env.ATTACHMENT_BUCKET;
    delete process.env.ATTACHMENT_SAVE_DIR;
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe('selectStrategy', () => {
    it('should select S3Strategy when ATTACHMENT_BUCKET is configured', () => {
      process.env.ATTACHMENT_BUCKET = 'test-bucket';
      
      const strategy = StorageStrategySelector.selectStrategy();
      
      expect(strategy).toBeInstanceOf(S3StorageStrategy);
    });

    it('should select LocalStrategy when only ATTACHMENT_SAVE_DIR is configured', () => {
      process.env.ATTACHMENT_SAVE_DIR = '/tmp/attachments';
      
      const strategy = StorageStrategySelector.selectStrategy();
      
      expect(strategy).toBeInstanceOf(LocalStorageStrategy);
    });

    it('should prefer S3Strategy when both configurations are present', () => {
      process.env.ATTACHMENT_BUCKET = 'test-bucket';
      process.env.ATTACHMENT_SAVE_DIR = '/tmp/attachments';
      
      const strategy = StorageStrategySelector.selectStrategy();
      
      expect(strategy).toBeInstanceOf(S3StorageStrategy);
    });

    it('should throw NotDownloadPathException when no configuration is present', () => {
      expect(() => {
        StorageStrategySelector.selectStrategy();
      }).toThrow(NotDownloadPathException);
    });
  });

  describe('detectStorageType', () => {
    it('should detect S3 when ATTACHMENT_BUCKET is configured', () => {
      process.env.ATTACHMENT_BUCKET = 'test-bucket';
      
      const type = StorageStrategySelector.detectStorageType();
      
      expect(type).toBe(StorageType.S3);
    });

    it('should detect LOCAL when only ATTACHMENT_SAVE_DIR is configured', () => {
      process.env.ATTACHMENT_SAVE_DIR = '/tmp/attachments';
      
      const type = StorageStrategySelector.detectStorageType();
      
      expect(type).toBe(StorageType.LOCAL);
    });

    it('should prefer S3 when both are configured', () => {
      process.env.ATTACHMENT_BUCKET = 'test-bucket';
      process.env.ATTACHMENT_SAVE_DIR = '/tmp/attachments';
      
      const type = StorageStrategySelector.detectStorageType();
      
      expect(type).toBe(StorageType.S3);
    });

    it('should return null when no configuration is present', () => {
      const type = StorageStrategySelector.detectStorageType();
      
      expect(type).toBeNull();
    });
  });

  describe('createStrategy', () => {
    it('should create LocalStorageStrategy for LOCAL type', () => {
      process.env.ATTACHMENT_SAVE_DIR = '/tmp/attachments';
      
      const strategy = StorageStrategySelector.createStrategy(StorageType.LOCAL);
      
      expect(strategy).toBeInstanceOf(LocalStorageStrategy);
    });

    it('should create S3StorageStrategy for S3 type', () => {
      process.env.ATTACHMENT_BUCKET = 'test-bucket';
      
      const strategy = StorageStrategySelector.createStrategy(StorageType.S3);
      
      expect(strategy).toBeInstanceOf(S3StorageStrategy);
    });
  });

  describe('validateStorageConfiguration', () => {
    it('should not throw when valid configuration exists', () => {
      process.env.ATTACHMENT_BUCKET = 'test-bucket';
      
      expect(() => {
        StorageStrategySelector.validateStorageConfiguration();
      }).not.toThrow();
    });

    it('should throw NotDownloadPathException when no configuration exists', () => {
      expect(() => {
        StorageStrategySelector.validateStorageConfiguration();
      }).toThrow(NotDownloadPathException);
    });
  });
});