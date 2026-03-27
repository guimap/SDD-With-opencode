import { StorageStrategySelector, StorageType } from '../../services/StorageStrategySelector';
import { LocalStorageStrategy } from '../../services/LocalStorageStrategy';
import { S3StorageStrategy } from '../../services/S3StorageStrategy';
import { NotDownloadPathException } from '../../interfaces/IStorageStrategy';
import * as EnvConfig from '../../config/EnvConfig';

jest.mock('../../config/EnvConfig');

const mockedEnvConfig = EnvConfig as jest.Mocked<typeof EnvConfig>;

describe('StorageStrategySelector', () => {

  beforeEach(() => {
    // Default: nothing configured
    mockedEnvConfig.isS3.mockReturnValue(false);
    mockedEnvConfig.isLocal.mockReturnValue(false);
    mockedEnvConfig.getStorageType.mockReturnValue(null);
    mockedEnvConfig.getAttachmentBucket.mockReturnValue('');
    mockedEnvConfig.getAttachmentPrefix.mockReturnValue('');
    mockedEnvConfig.getAttachmentSaveDir.mockReturnValue('');
    mockedEnvConfig.getAwsRegion.mockReturnValue('us-east-1');
  });

  describe('selectStrategy', () => {
    it('should select S3Strategy when ATTACHMENT_BUCKET is configured', () => {
      mockedEnvConfig.isS3.mockReturnValue(true);
      mockedEnvConfig.getAttachmentBucket.mockReturnValue('test-bucket');
      
      const strategy = StorageStrategySelector.selectStrategy();
      
      expect(strategy).toBeInstanceOf(S3StorageStrategy);
    });

    it('should select LocalStrategy when only ATTACHMENT_SAVE_DIR is configured', () => {
      mockedEnvConfig.isLocal.mockReturnValue(true);
      mockedEnvConfig.getAttachmentSaveDir.mockReturnValue('/tmp/attachments');
      
      const strategy = StorageStrategySelector.selectStrategy();
      
      expect(strategy).toBeInstanceOf(LocalStorageStrategy);
    });

    it('should prefer S3Strategy when both configurations are present', () => {
      mockedEnvConfig.isS3.mockReturnValue(true);
      mockedEnvConfig.isLocal.mockReturnValue(true);
      mockedEnvConfig.getAttachmentBucket.mockReturnValue('test-bucket');
      mockedEnvConfig.getAttachmentSaveDir.mockReturnValue('/tmp/attachments');
      
      const strategy = StorageStrategySelector.selectStrategy();
      
      expect(strategy).toBeInstanceOf(S3StorageStrategy);
    });

    it('should throw NotDownloadPathException when no configuration is present', () => {
      expect(() => {
        StorageStrategySelector.selectStrategy();
      }).toThrow(NotDownloadPathException);
    });
  });

  describe('getCurrentType', () => {
    it('should detect S3 when ATTACHMENT_BUCKET is configured', () => {
      mockedEnvConfig.getStorageType.mockReturnValue('s3');
      
      const type = StorageStrategySelector.getCurrentType();
      
      expect(type).toBe(StorageType.S3);
    });

    it('should detect LOCAL when only ATTACHMENT_SAVE_DIR is configured', () => {
      mockedEnvConfig.getStorageType.mockReturnValue('local');
      
      const type = StorageStrategySelector.getCurrentType();
      
      expect(type).toBe(StorageType.LOCAL);
    });

    it('should prefer S3 when both are configured', () => {
      // getStorageType returns 's3' when both are set (S3 precedence)
      mockedEnvConfig.getStorageType.mockReturnValue('s3');
      
      const type = StorageStrategySelector.getCurrentType();
      
      expect(type).toBe(StorageType.S3);
    });

    it('should return null when no configuration is present', () => {
      mockedEnvConfig.getStorageType.mockReturnValue(null);
      
      const type = StorageStrategySelector.getCurrentType();
      
      expect(type).toBeNull();
    });
  });

  describe('createStrategy', () => {
    it('should create LocalStorageStrategy for LOCAL type', () => {
      mockedEnvConfig.getAttachmentSaveDir.mockReturnValue('/tmp/attachments');
      
      const strategy = StorageStrategySelector.createStrategy(StorageType.LOCAL);
      
      expect(strategy).toBeInstanceOf(LocalStorageStrategy);
    });

    it('should create S3StorageStrategy for S3 type', () => {
      mockedEnvConfig.getAttachmentBucket.mockReturnValue('test-bucket');
      
      const strategy = StorageStrategySelector.createStrategy(StorageType.S3);
      
      expect(strategy).toBeInstanceOf(S3StorageStrategy);
    });
  });

  describe('validateStorageConfiguration', () => {
    it('should not throw when valid configuration exists', () => {
      mockedEnvConfig.isS3.mockReturnValue(true);
      mockedEnvConfig.getAttachmentBucket.mockReturnValue('test-bucket');
      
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
