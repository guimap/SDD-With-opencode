/**
 * Unit tests for the centralized EnvConfig module.
 *
 * These tests exercise the REAL EnvConfig functions against process.env.
 * jest.setup.js provides env save/restore as a safety net, but we also
 * use a local save/restore to be explicit about which env vars we set.
 *
 * This is the ONE place where mutating process.env is acceptable because
 * EnvConfig IS the boundary between process.env and the rest of the app.
 */

describe('EnvConfig', () => {
  const originalEnv = process.env;

  // We re-import fresh each time because jest.config has resetModules: true,
  // but to be safe we use dynamic import inside each describe block.
  let EnvConfig: typeof import('../../config/EnvConfig');

  beforeEach(async () => {
    jest.resetModules();
    process.env = { ...originalEnv };
    EnvConfig = await import('../../config/EnvConfig');
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  // ---------------------------------------------------------------------------
  // isLocal
  // ---------------------------------------------------------------------------
  describe('isLocal', () => {
    it('returns true when ATTACHMENT_SAVE_DIR is set', () => {
      process.env.ATTACHMENT_SAVE_DIR = '/tmp/attachments';
      expect(EnvConfig.isLocal()).toBe(true);
    });

    it('returns false when ATTACHMENT_SAVE_DIR is empty', () => {
      process.env.ATTACHMENT_SAVE_DIR = '';
      expect(EnvConfig.isLocal()).toBe(false);
    });

    it('returns false when ATTACHMENT_SAVE_DIR is not set', () => {
      delete process.env.ATTACHMENT_SAVE_DIR;
      expect(EnvConfig.isLocal()).toBe(false);
    });
  });

  // ---------------------------------------------------------------------------
  // isS3
  // ---------------------------------------------------------------------------
  describe('isS3', () => {
    it('returns true when ATTACHMENT_BUCKET is set', () => {
      process.env.ATTACHMENT_BUCKET = 'my-bucket';
      expect(EnvConfig.isS3()).toBe(true);
    });

    it('returns false when ATTACHMENT_BUCKET is empty', () => {
      process.env.ATTACHMENT_BUCKET = '';
      expect(EnvConfig.isS3()).toBe(false);
    });

    it('returns false when ATTACHMENT_BUCKET is not set', () => {
      delete process.env.ATTACHMENT_BUCKET;
      expect(EnvConfig.isS3()).toBe(false);
    });
  });

  // ---------------------------------------------------------------------------
  // getStorageType
  // ---------------------------------------------------------------------------
  describe('getStorageType', () => {
    it('returns "s3" when ATTACHMENT_BUCKET is set', () => {
      process.env.ATTACHMENT_BUCKET = 'bucket';
      delete process.env.ATTACHMENT_SAVE_DIR;
      expect(EnvConfig.getStorageType()).toBe('s3');
    });

    it('returns "local" when only ATTACHMENT_SAVE_DIR is set', () => {
      delete process.env.ATTACHMENT_BUCKET;
      process.env.ATTACHMENT_SAVE_DIR = '/tmp';
      expect(EnvConfig.getStorageType()).toBe('local');
    });

    it('returns "s3" when both are set (S3 wins)', () => {
      process.env.ATTACHMENT_BUCKET = 'bucket';
      process.env.ATTACHMENT_SAVE_DIR = '/tmp';
      expect(EnvConfig.getStorageType()).toBe('s3');
    });

    it('returns null when neither is set', () => {
      delete process.env.ATTACHMENT_BUCKET;
      delete process.env.ATTACHMENT_SAVE_DIR;
      expect(EnvConfig.getStorageType()).toBeNull();
    });
  });

  // ---------------------------------------------------------------------------
  // getAttachmentSaveDir
  // ---------------------------------------------------------------------------
  describe('getAttachmentSaveDir', () => {
    it('returns trimmed value', () => {
      process.env.ATTACHMENT_SAVE_DIR = '  /tmp/test  ';
      expect(EnvConfig.getAttachmentSaveDir()).toBe('/tmp/test');
    });

    it('returns empty string when not set', () => {
      delete process.env.ATTACHMENT_SAVE_DIR;
      expect(EnvConfig.getAttachmentSaveDir()).toBe('');
    });
  });

  // ---------------------------------------------------------------------------
  // getAttachmentBucket
  // ---------------------------------------------------------------------------
  describe('getAttachmentBucket', () => {
    it('returns trimmed value', () => {
      process.env.ATTACHMENT_BUCKET = '  my-bucket  ';
      expect(EnvConfig.getAttachmentBucket()).toBe('my-bucket');
    });

    it('returns empty string when not set', () => {
      delete process.env.ATTACHMENT_BUCKET;
      expect(EnvConfig.getAttachmentBucket()).toBe('');
    });
  });

  // ---------------------------------------------------------------------------
  // getAttachmentPrefix
  // ---------------------------------------------------------------------------
  describe('getAttachmentPrefix', () => {
    it('returns trimmed value', () => {
      process.env.ATTACHMENT_PREFIX = '  docs/  ';
      expect(EnvConfig.getAttachmentPrefix()).toBe('docs/');
    });

    it('returns empty string when not set', () => {
      delete process.env.ATTACHMENT_PREFIX;
      expect(EnvConfig.getAttachmentPrefix()).toBe('');
    });
  });

  // ---------------------------------------------------------------------------
  // getAwsRegion
  // ---------------------------------------------------------------------------
  describe('getAwsRegion', () => {
    it('returns AWS_REGION when set', () => {
      process.env.AWS_REGION = 'eu-west-1';
      expect(EnvConfig.getAwsRegion()).toBe('eu-west-1');
    });

    it('defaults to us-east-1 when not set', () => {
      delete process.env.AWS_REGION;
      expect(EnvConfig.getAwsRegion()).toBe('us-east-1');
    });
  });

  // ---------------------------------------------------------------------------
  // getMaxSizeMB — this is the critical edge-case function
  // ---------------------------------------------------------------------------
  describe('getMaxSizeMB', () => {
    it('returns override when provided and positive', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = '5';
      expect(EnvConfig.getMaxSizeMB(15)).toBe(15);
    });

    it('reads from env when no override', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = '7';
      expect(EnvConfig.getMaxSizeMB()).toBe(7);
    });

    it('returns default 10 when env is not set', () => {
      delete process.env.MAX_ATTACHMENT_SIZE_MB;
      expect(EnvConfig.getMaxSizeMB()).toBe(10);
    });

    it('returns default 10 when env is invalid string', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = 'invalid';
      expect(EnvConfig.getMaxSizeMB()).toBe(10);
    });

    it('returns default 10 when env is negative', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = '-5';
      expect(EnvConfig.getMaxSizeMB()).toBe(10);
    });

    it('returns default 10 when env is zero', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = '0';
      expect(EnvConfig.getMaxSizeMB()).toBe(10);
    });

    it('returns default 10 when env is empty string', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = '';
      expect(EnvConfig.getMaxSizeMB()).toBe(10);
    });

    it('handles fractional values correctly', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = '0.5';
      expect(EnvConfig.getMaxSizeMB()).toBe(0.5);
    });

    it('ignores override when it is zero', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = '7';
      expect(EnvConfig.getMaxSizeMB(0)).toBe(7);
    });

    it('ignores override when it is negative', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = '7';
      expect(EnvConfig.getMaxSizeMB(-3)).toBe(7);
    });
  });

  // ---------------------------------------------------------------------------
  // getMaxSizeBytes
  // ---------------------------------------------------------------------------
  describe('getMaxSizeBytes', () => {
    it('converts MB to bytes', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = '5';
      expect(EnvConfig.getMaxSizeBytes()).toBe(5 * 1024 * 1024);
    });

    it('uses override', () => {
      expect(EnvConfig.getMaxSizeBytes(3)).toBe(3 * 1024 * 1024);
    });

    it('defaults to 10MB in bytes', () => {
      delete process.env.MAX_ATTACHMENT_SIZE_MB;
      expect(EnvConfig.getMaxSizeBytes()).toBe(10 * 1024 * 1024);
    });
  });

  // ---------------------------------------------------------------------------
  // getStorageTypeEnv
  // ---------------------------------------------------------------------------
  describe('getStorageTypeEnv', () => {
    it('returns STORAGE_TYPE when set', () => {
      process.env.STORAGE_TYPE = 'local';
      expect(EnvConfig.getStorageTypeEnv()).toBe('local');
    });

    it('returns undefined when not set', () => {
      delete process.env.STORAGE_TYPE;
      expect(EnvConfig.getStorageTypeEnv()).toBeUndefined();
    });
  });
});
