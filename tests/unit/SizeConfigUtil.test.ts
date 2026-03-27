import { SizeConfigUtil } from '../../app/src/utils/SizeConfigUtil';
import * as EnvConfig from '../../app/src/config/EnvConfig';

// Mock EnvConfig so we never touch process.env
jest.mock('../../app/src/config/EnvConfig');
const mockEnvConfig = EnvConfig as jest.Mocked<typeof EnvConfig>;

describe('SizeConfigUtil', () => {
  beforeEach(() => {
    // Default: no override, env returns default 10MB
    mockEnvConfig.getMaxSizeMB.mockImplementation((overrideMB?: number) => {
      if (overrideMB !== undefined && overrideMB > 0) return overrideMB;
      return 10;
    });
    mockEnvConfig.getMaxSizeBytes.mockImplementation((overrideMB?: number) => {
      if (overrideMB !== undefined && overrideMB > 0) return overrideMB * 1024 * 1024;
      return 10 * 1024 * 1024;
    });
  });

  describe('getMaxAttachmentSizeMB', () => {
    it('should use explicit parameter when provided', () => {
      const result = SizeConfigUtil.getMaxAttachmentSizeMB(15);
      expect(result).toBe(15);
      expect(mockEnvConfig.getMaxSizeMB).toHaveBeenCalledWith(15);
    });

    it('should use environment variable when no parameter provided', () => {
      // Simulate env returning 7
      mockEnvConfig.getMaxSizeMB.mockReturnValue(7);

      const result = SizeConfigUtil.getMaxAttachmentSizeMB();
      expect(result).toBe(7);
      expect(mockEnvConfig.getMaxSizeMB).toHaveBeenCalledWith(undefined);
    });

    it('should use default 10MB when no config available', () => {
      const result = SizeConfigUtil.getMaxAttachmentSizeMB();
      expect(result).toBe(10);
    });

    it('should delegate invalid/negative/zero handling to EnvConfig', () => {
      // EnvConfig.getMaxSizeMB already handles invalid, negative, zero -> returns 10
      mockEnvConfig.getMaxSizeMB.mockReturnValue(10);

      expect(SizeConfigUtil.getMaxAttachmentSizeMB()).toBe(10);
    });
  });

  describe('getMaxAttachmentSizeBytes', () => {
    it('should convert MB to bytes correctly', () => {
      mockEnvConfig.getMaxSizeBytes.mockReturnValue(5 * 1024 * 1024);

      const result = SizeConfigUtil.getMaxAttachmentSizeBytes(5);
      expect(result).toBe(5 * 1024 * 1024);
      expect(mockEnvConfig.getMaxSizeBytes).toHaveBeenCalledWith(5);
    });

    it('should use environment configuration for bytes conversion', () => {
      mockEnvConfig.getMaxSizeBytes.mockReturnValue(3 * 1024 * 1024);

      const result = SizeConfigUtil.getMaxAttachmentSizeBytes();
      expect(result).toBe(3 * 1024 * 1024);
      expect(mockEnvConfig.getMaxSizeBytes).toHaveBeenCalledWith(undefined);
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
      mockEnvConfig.getMaxSizeBytes.mockReturnValue(8 * 1024 * 1024);

      const result = SizeConfigUtil.isWithinSizeLimit(6 * 1024 * 1024); // 6MB vs 8MB from env
      expect(result).toBe(true);
    });

    it('should use environment configuration for exceeding check', () => {
      mockEnvConfig.getMaxSizeBytes.mockReturnValue(3 * 1024 * 1024);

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
      mockEnvConfig.getMaxSizeMB.mockReturnValue(5);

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
