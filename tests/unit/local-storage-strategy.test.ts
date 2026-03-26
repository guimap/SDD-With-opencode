import * as fs from 'fs/promises';
import * as path from 'path';
import { LocalStorageStrategy } from '../../app/src/services/local-storage-strategy';
import { ILocalStorageConfig } from '../../app/src/interfaces/storage-strategy.interface';

// Mock fs module
jest.mock('fs/promises');
const mockFs = fs as jest.Mocked<typeof fs>;

describe('LocalStorageStrategy', () => {
  let strategy: LocalStorageStrategy;
  let mockConfig: ILocalStorageConfig;
  let testBase64: string;
  let testBuffer: Buffer;

  beforeEach(() => {
    jest.clearAllMocks();
    mockConfig = { saveDir: '/test/attachments' };
    strategy = new LocalStorageStrategy(mockConfig);
    
    // Test PDF content (minimal PDF header)
    testBuffer = Buffer.from('%PDF-1.4\n1 0 obj\n<<\n/Type /Pages\n>>\nendobj\n');
    testBase64 = testBuffer.toString('base64');
  });

  describe('Constructor validation', () => {
    it('should throw NotDownloadPathException when saveDir is missing', () => {
      expect(() => {
        new LocalStorageStrategy({ saveDir: '' });
      }).toThrow('NotDownloadPathException: ATTACHMENT_SAVE_DIR is required for local storage');
    });

    it('should create strategy when saveDir is provided', () => {
      expect(() => {
        new LocalStorageStrategy({ saveDir: '/valid/path' });
      }).not.toThrow();
    });
  });

  describe('Filename sanitization', () => {
    beforeEach(() => {
      mockFs.mkdir.mockResolvedValue(undefined);
      mockFs.writeFile.mockResolvedValue();
    });

    it('should sanitize filename with path traversal attempts', async () => {
      const maliciousFilename = '../../../etc/passwd';
      
      await strategy.save(testBase64, maliciousFilename);
      
      expect(mockFs.writeFile).toHaveBeenCalledWith(
        path.join(mockConfig.saveDir, 'passwd'),
        testBuffer
      );
    });

    it('should sanitize filename with special characters', async () => {
      const specialFilename = 'test@file#with$special%chars!.pdf';
      
      await strategy.save(testBase64, specialFilename);
      
      expect(mockFs.writeFile).toHaveBeenCalledWith(
        path.join(mockConfig.saveDir, 'test_file_with_special_chars_.pdf'),
        testBuffer
      );
    });

    it('should preserve valid filename characters', async () => {
      const validFilename = 'test-document_v1.2.pdf';
      
      await strategy.save(testBase64, validFilename);
      
      expect(mockFs.writeFile).toHaveBeenCalledWith(
        path.join(mockConfig.saveDir, 'test-document_v1.2.pdf'),
        testBuffer
      );
    });
  });

  describe('Successful save operations', () => {
    beforeEach(() => {
      mockFs.mkdir.mockResolvedValue(undefined);
      mockFs.writeFile.mockResolvedValue();
    });

    it('should save file successfully with default overwrite behavior', async () => {
      const filename = 'test.pdf';
      const expectedPath = path.join(mockConfig.saveDir, filename);
      
      const result = await strategy.save(testBase64, filename);
      
      expect(mockFs.mkdir).toHaveBeenCalledWith(mockConfig.saveDir, { recursive: true });
      expect(mockFs.writeFile).toHaveBeenCalledWith(expectedPath, testBuffer);
      expect(result).toBe(expectedPath);
    });

    it('should save file successfully with explicit overwrite=true', async () => {
      const filename = 'test.pdf';
      const expectedPath = path.join(mockConfig.saveDir, filename);
      
      const result = await strategy.save(testBase64, filename, true);
      
      expect(mockFs.writeFile).toHaveBeenCalledWith(expectedPath, testBuffer);
      expect(result).toBe(expectedPath);
    });

    it('should create directory if it does not exist', async () => {
      const filename = 'test.pdf';
      
      await strategy.save(testBase64, filename);
      
      expect(mockFs.mkdir).toHaveBeenCalledWith(mockConfig.saveDir, { recursive: true });
    });
  });

  describe('Overwrite behavior', () => {
    it('should allow overwrite when file exists and overwrite=true', async () => {
      const filename = 'existing.pdf';
      const expectedPath = path.join(mockConfig.saveDir, filename);
      
      mockFs.mkdir.mockResolvedValue(undefined);
      mockFs.writeFile.mockResolvedValue();
      
      const result = await strategy.save(testBase64, filename, true);
      
      expect(mockFs.writeFile).toHaveBeenCalledWith(expectedPath, testBuffer);
      expect(result).toBe(expectedPath);
    });

    it('should fail when file exists and overwrite=false', async () => {
      const filename = 'existing.pdf';
      
      mockFs.mkdir.mockResolvedValue(undefined);
      mockFs.access.mockResolvedValue(); // File exists
      
      await expect(strategy.save(testBase64, filename, false)).rejects.toThrow(
        'File existing.pdf already exists and overwrite is disabled'
      );
      
      expect(mockFs.writeFile).not.toHaveBeenCalled();
    });

    it('should proceed when file does not exist and overwrite=false', async () => {
      const filename = 'new.pdf';
      const expectedPath = path.join(mockConfig.saveDir, filename);
      
      mockFs.mkdir.mockResolvedValue(undefined);
      mockFs.access.mockRejectedValue({ code: 'ENOENT' }); // File doesn't exist
      mockFs.writeFile.mockResolvedValue();
      
      const result = await strategy.save(testBase64, filename, false);
      
      expect(mockFs.writeFile).toHaveBeenCalledWith(expectedPath, testBuffer);
      expect(result).toBe(expectedPath);
    });
  });

  describe('Error handling', () => {
    it('should handle directory creation failure', async () => {
      const filename = 'test.pdf';
      
      mockFs.mkdir.mockRejectedValue(new Error('Permission denied'));
      
      await expect(strategy.save(testBase64, filename)).rejects.toThrow(
        'Failed to save attachment to local storage: Permission denied'
      );
    });

    it('should handle file write failure', async () => {
      const filename = 'test.pdf';
      
      mockFs.mkdir.mockResolvedValue(undefined);
      mockFs.writeFile.mockRejectedValue(new Error('Disk full'));
      
      await expect(strategy.save(testBase64, filename)).rejects.toThrow(
        'Failed to save attachment to local storage: Disk full'
      );
    });

    it('should handle invalid base64 content', async () => {
      const filename = 'test.pdf';
      const invalidBase64 = 'invalid-base64-content!@#';
      
      mockFs.mkdir.mockResolvedValue(undefined);
      // Buffer.from should still work but create invalid content
      mockFs.writeFile.mockResolvedValue();
      
      // The strategy should still try to save (base64 validation is not its responsibility)
      await expect(strategy.save(invalidBase64, filename)).resolves.toBeDefined();
    });

    it('should handle access check failure for overwrite=false', async () => {
      const filename = 'test.pdf';
      
      mockFs.mkdir.mockResolvedValue(undefined);
      mockFs.access.mockRejectedValue(new Error('Permission error')); // Not ENOENT
      
      await expect(strategy.save(testBase64, filename, false)).rejects.toThrow(
        'Failed to save attachment to local storage: Permission error'
      );
    });
  });
});