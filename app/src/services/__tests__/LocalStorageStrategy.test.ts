import { LocalStorageStrategy } from '../../services/LocalStorageStrategy';
import { NotDownloadPathException } from '../../interfaces/IStorageStrategy';
import * as fs from 'fs/promises';
import * as path from 'path';

// Mock fs/promises
jest.mock('fs/promises');
const mockedFs = fs as jest.Mocked<typeof fs>;

describe('LocalStorageStrategy', () => {
  const originalEnv = process.env;
  
  beforeEach(() => {
    // Reset environment
    process.env = { ...originalEnv };
    delete process.env.ATTACHMENT_SAVE_DIR;
    
    // Reset mocks
    jest.clearAllMocks();
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  describe('constructor', () => {
    it('should throw NotDownloadPathException when ATTACHMENT_SAVE_DIR is not configured', () => {
      expect(() => {
        new LocalStorageStrategy();
      }).toThrow(NotDownloadPathException);
      
      expect(() => {
        new LocalStorageStrategy();
      }).toThrow('ATTACHMENT_SAVE_DIR não está configurado para storage local');
    });

    it('should not throw when ATTACHMENT_SAVE_DIR is configured', () => {
      process.env.ATTACHMENT_SAVE_DIR = '/tmp/attachments';
      
      expect(() => {
        new LocalStorageStrategy();
      }).not.toThrow();
    });
  });

  describe('save', () => {
    beforeEach(() => {
      process.env.ATTACHMENT_SAVE_DIR = '/tmp/attachments';
      
      // Mock successful fs operations
      mockedFs.access.mockResolvedValue(undefined);
      mockedFs.writeFile.mockResolvedValue(undefined);
    });

    it('should save file successfully with correct path', async () => {
      const strategy = new LocalStorageStrategy();
      const base64Data = 'dGVzdCBkYXRh'; // "test data" in base64
      const filename = 'test.pdf';
      
      const result = await strategy.save(base64Data, filename);
      
      expect(result).toBe(path.join('/tmp/attachments', 'test.pdf'));
      expect(mockedFs.writeFile).toHaveBeenCalledWith(
        path.join('/tmp/attachments', 'test.pdf'),
        Buffer.from(base64Data, 'base64')
      );
    });

    it('should sanitize dangerous filenames', async () => {
      const strategy = new LocalStorageStrategy();
      const base64Data = 'dGVzdCBkYXRh';
      const filename = '../../etc/passwd';
      
      const result = await strategy.save(base64Data, filename);
      
      expect(result).toBe(path.join('/tmp/attachments', '______etc_passwd'));
      expect(mockedFs.writeFile).toHaveBeenCalledWith(
        path.join('/tmp/attachments', '______etc_passwd'),
        expect.any(Buffer)
      );
    });

    it('should create directory if it does not exist', async () => {
      const strategy = new LocalStorageStrategy();
      
      // Mock directory not existing
      mockedFs.access.mockRejectedValueOnce({ code: 'ENOENT' } as NodeJS.ErrnoException);
      mockedFs.mkdir.mockResolvedValue(undefined);
      
      await strategy.save('dGVzdA==', 'test.pdf');
      
      expect(mockedFs.mkdir).toHaveBeenCalledWith('/tmp/attachments', { recursive: true });
    });

    it('should throw error when overwrite is disabled and file exists', async () => {
      const strategy = new LocalStorageStrategy();
      
      // Mock file exists (access succeeds)
      mockedFs.access.mockResolvedValueOnce(undefined);
      
      await expect(
        strategy.save('dGVzdA==', 'test.pdf', false)
      ).rejects.toThrow('Arquivo test.pdf já existe e overwrite está desabilitado');
    });

    it('should handle filesystem errors gracefully', async () => {
      const strategy = new LocalStorageStrategy();
      
      mockedFs.writeFile.mockRejectedValue(new Error('Permission denied'));
      
      await expect(
        strategy.save('dGVzdA==', 'test.pdf')
      ).rejects.toThrow('Falha ao salvar attachment localmente: Permission denied');
    });
  });

  describe('sanitizeFilename', () => {
    it('should remove dangerous characters', () => {
      process.env.ATTACHMENT_SAVE_DIR = '/tmp/attachments';
      const strategy = new LocalStorageStrategy();
      
      // Use reflection to access private method for testing
      const sanitize = (strategy as any).sanitizeFilename.bind(strategy);
      
      expect(sanitize('file<>:"|?*.pdf')).toBe('file_______.pdf');
      expect(sanitize('../../../evil.pdf')).toBe('_________evil.pdf');
      expect(sanitize('.hidden.pdf')).toBe('_hidden.pdf');
    });
  });
});