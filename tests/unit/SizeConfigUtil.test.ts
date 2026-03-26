import { SizeConfigUtil } from '../../app/src/utils/SizeConfigUtil';

describe('SizeConfigUtil', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
    delete process.env.MAX_ATTACHMENT_SIZE_MB;
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe('getMaxAttachmentSizeMB', () => {
    it('should use explicit parameter when provided', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = '5';
      const result = SizeConfigUtil.getMaxAttachmentSizeMB(15);
      expect(result).toBe(15);
    });

    it('should use environment variable when no parameter provided', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = '7';
      const result = SizeConfigUtil.getMaxAttachmentSizeMB();
      expect(result).toBe(7);
    });

    it('should use default 10MB when no config available', () => {
      const result = SizeConfigUtil.getMaxAttachmentSizeMB();
      expect(result).toBe(10);
    });

    it('should use default when environment variable is invalid', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = 'invalid';
      const result = SizeConfigUtil.getMaxAttachmentSizeMB();
      expect(result).toBe(10);
    });

    it('should use default when environment variable is negative', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = '-5';
      const result = SizeConfigUtil.getMaxAttachmentSizeMB();
      expect(result).toBe(10);
    });

    it('should use default when environment variable is zero', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = '0';
      const result = SizeConfigUtil.getMaxAttachmentSizeMB();
      expect(result).toBe(10);
    });
  });

  describe('getMaxAttachmentSizeBytes', () => {
    it('should convert MB to bytes correctly', () => {
      const result = SizeConfigUtil.getMaxAttachmentSizeBytes(5);
      expect(result).toBe(5 * 1024 * 1024);
    });

    it('should use environment configuration for bytes conversion', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = '3';
      const result = SizeConfigUtil.getMaxAttachmentSizeBytes();
      expect(result).toBe(3 * 1024 * 1024);
    });

    it('should use default 10MB in bytes when no config', () => {
      const result = SizeConfigUtil.getMaxAttachmentSizeBytes();
      expect(result).toBe(10 * 1024 * 1024);
    });
  });

  describe('isWithinSizeLimit', () => {
    it('should return true for size within limit', () => {
      const result = SizeConfigUtil.isWithinSizeLimit(5 * 1024 * 1024, 10); // 5MB vs 10MB limit
      expect(result).toBe(true);
    });

    it('should return false for size exceeding limit', () => {
      const result = SizeConfigUtil.isWithinSizeLimit(15 * 1024 * 1024, 10); // 15MB vs 10MB limit
      expect(result).toBe(false);
    });

    it('should return true for size exactly at limit', () => {
      const result = SizeConfigUtil.isWithinSizeLimit(10 * 1024 * 1024, 10); // 10MB vs 10MB limit
      expect(result).toBe(true);
    });

    it('should use environment configuration when no explicit limit', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = '8';
      const result = SizeConfigUtil.isWithinSizeLimit(6 * 1024 * 1024); // 6MB vs 8MB from env
      expect(result).toBe(true);
    });

    it('should use environment configuration for exceeding check', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = '3';
      const result = SizeConfigUtil.isWithinSizeLimit(5 * 1024 * 1024); // 5MB vs 3MB from env
      expect(result).toBe(false);
    });
  });

  describe('getSizeExceededMessage', () => {
    it('should format message correctly for explicit limit', () => {
      const sizeBytes = 12 * 1024 * 1024; // 12MB
      const result = SizeConfigUtil.getSizeExceededMessage(sizeBytes, 10);
      expect(result).toMatch(/12\.00MB.*excede.*10\.00MB/);
    });

    it('should format message correctly using environment configuration', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = '5';
      const sizeBytes = 8 * 1024 * 1024; // 8MB
      const result = SizeConfigUtil.getSizeExceededMessage(sizeBytes);
      expect(result).toMatch(/8\.00MB.*excede.*5\.00MB/);
    });

    it('should format message correctly using default limit', () => {
      const sizeBytes = 15 * 1024 * 1024; // 15MB
      const result = SizeConfigUtil.getSizeExceededMessage(sizeBytes);
      expect(result).toMatch(/15\.00MB.*excede.*10\.00MB/);
    });

    it('should handle fractional sizes correctly', () => {
      const sizeBytes = 1.5 * 1024 * 1024; // 1.5MB
      const result = SizeConfigUtil.getSizeExceededMessage(sizeBytes, 1);
      expect(result).toMatch(/1\.50MB.*excede.*1\.00MB/);
    });
  });
});