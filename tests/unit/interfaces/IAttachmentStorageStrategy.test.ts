import { IAttachmentStorageStrategy, LocalStorageConfiguration, S3StorageConfiguration } from '../../../app/src/interfaces/IAttachmentStorageStrategy';
import { NotDownloadPathException } from '../../../app/src/errors';

/**
 * Implementação mock para testes da interface IAttachmentStorageStrategy
 */
class MockStorageStrategy implements IAttachmentStorageStrategy {
  private config: any;
  private shouldFailSave: boolean = false;
  private shouldFailValidation: boolean = false;

  constructor(config: any) {
    this.config = config;
  }

  setShouldFailSave(fail: boolean): void {
    this.shouldFailSave = fail;
  }

  setShouldFailValidation(fail: boolean): void {
    this.shouldFailValidation = fail;
  }

  async save(filename: string, content: string, overwrite: boolean = true): Promise<string> {
    if (this.shouldFailSave) {
      throw new Error('Failed to save attachment - mock error');
    }

    // Use content to validate it's a valid base64 (simple check)
    if (!content || content.length === 0) {
      throw new Error('Content cannot be empty');
    }

    // Simula sanitização do filename
    const sanitizedFilename = filename.replace(/[^a-zA-Z0-9.-]/g, '_');
    
    // Use overwrite flag for simulation
    const prefix = overwrite ? '' : 'new_';
    
    // Simula salvamento
    const savedPath = this.config.prefix ? 
      `${this.config.prefix}/${prefix}${sanitizedFilename}` : 
      `${this.config.saveDirectory || 'mock-dir'}/${prefix}${sanitizedFilename}`;

    return savedPath;
  }

  validateConfiguration(): boolean {
    if (this.shouldFailValidation) {
      throw new NotDownloadPathException('Required storage configuration missing');
    }

    // Valida configuração mock
    if (this.config.type === 'local' && !this.config.saveDirectory) {
      throw new NotDownloadPathException('ATTACHMENT_SAVE_DIR is required for local storage');
    }
    
    if (this.config.type === 's3' && !this.config.bucket) {
      throw new NotDownloadPathException('ATTACHMENT_BUCKET is required for S3 storage');
    }

    return true;
  }
}

describe('IAttachmentStorageStrategy Interface Contract', () => {
  describe('save method', () => {
    it('should save attachment with base64 content and filename', async () => {
      // Arrange
      const mockStrategy = new MockStorageStrategy({ 
        type: 'local', 
        saveDirectory: '/tmp/attachments' 
      });
      const filename = 'test-document.pdf';
      const base64Content = 'JVBERi0xLjQKJcfsj6IKNSAwIG9iago8PAovVHlwZSAvQ2F0YWxvZwo+PgplbmRvYmoKeHJlZgo='; // Sample PDF base64

      // Act
      const result = await mockStrategy.save(filename, base64Content);

      // Assert
      expect(result).toBeDefined();
      expect(result).toContain('test-document.pdf');
      expect(result).toContain('/tmp/attachments');
    });

    it('should sanitize filename during save operation', async () => {
      // Arrange
      const mockStrategy = new MockStorageStrategy({ 
        type: 'local', 
        saveDirectory: '/tmp/attachments' 
      });
      const unsafeFilename = '../../../etc/passwd.pdf';
      const base64Content = 'JVBERi0xLjQK';

      // Act
      const result = await mockStrategy.save(unsafeFilename, base64Content);

      // Assert
      expect(result).not.toContain('../');
      expect(result).toContain('.._.._.._etc_passwd.pdf'); // Sanitized
    });

    it('should support overwrite parameter with default true', async () => {
      // Arrange
      const mockStrategy = new MockStorageStrategy({ 
        type: 'local', 
        saveDirectory: '/tmp/attachments' 
      });
      const filename = 'existing-file.pdf';
      const base64Content = 'JVBERi0xLjQK';

      // Act - should not fail with default overwrite=true
      const result = await mockStrategy.save(filename, base64Content);

      // Assert
      expect(result).toBeDefined();
      expect(result).toContain('existing-file.pdf');
    });

    it('should throw error when save operation fails', async () => {
      // Arrange
      const mockStrategy = new MockStorageStrategy({ 
        type: 'local', 
        saveDirectory: '/tmp/attachments' 
      });
      mockStrategy.setShouldFailSave(true);
      const filename = 'test.pdf';
      const base64Content = 'JVBERi0xLjQK';

      // Act & Assert
      await expect(mockStrategy.save(filename, base64Content))
        .rejects.toThrow('Failed to save attachment');
    });
  });

  describe('validateConfiguration method', () => {
    it('should return true for valid local storage configuration', () => {
      // Arrange
      const mockStrategy = new MockStorageStrategy({ 
        type: 'local', 
        saveDirectory: '/tmp/attachments' 
      });

      // Act & Assert
      expect(mockStrategy.validateConfiguration()).toBe(true);
    });

    it('should return true for valid S3 storage configuration', () => {
      // Arrange
      const mockStrategy = new MockStorageStrategy({ 
        type: 's3', 
        bucket: 'my-attachment-bucket',
        prefix: 'attachments/' 
      });

      // Act & Assert
      expect(mockStrategy.validateConfiguration()).toBe(true);
    });

    it('should throw NotDownloadPathException for missing local directory', () => {
      // Arrange
      const mockStrategy = new MockStorageStrategy({ 
        type: 'local'
        // saveDirectory missing
      });

      // Act & Assert
      expect(() => mockStrategy.validateConfiguration())
        .toThrow('ATTACHMENT_SAVE_DIR is required');
    });

    it('should throw NotDownloadPathException for missing S3 bucket', () => {
      // Arrange
      const mockStrategy = new MockStorageStrategy({ 
        type: 's3'
        // bucket missing
      });

      // Act & Assert
      expect(() => mockStrategy.validateConfiguration())
        .toThrow('ATTACHMENT_BUCKET is required');
    });
  });

  describe('interface compliance', () => {
    it('should implement all required methods', () => {
      // Arrange
      const mockStrategy = new MockStorageStrategy({});

      // Act & Assert - Check that all interface methods exist
      expect(typeof mockStrategy.save).toBe('function');
      expect(typeof mockStrategy.validateConfiguration).toBe('function');
    });

    it('save method should return Promise<string>', async () => {
      // Arrange
      const mockStrategy = new MockStorageStrategy({ 
        type: 'local', 
        saveDirectory: '/tmp' 
      });

      // Act
      const result = mockStrategy.save('test.pdf', 'base64content');

      // Assert
      expect(result).toBeInstanceOf(Promise);
      expect(typeof await result).toBe('string');
    });

    it('validateConfiguration should return boolean or throw', () => {
      // Arrange
      const validStrategy = new MockStorageStrategy({ 
        type: 'local', 
        saveDirectory: '/tmp' 
      });
      const invalidStrategy = new MockStorageStrategy({ 
        type: 'local' 
      });

      // Act & Assert
      expect(typeof validStrategy.validateConfiguration()).toBe('boolean');
      expect(() => invalidStrategy.validateConfiguration()).toThrow();
    });
  });
});

describe('Storage Configuration Types', () => {
  describe('LocalStorageConfiguration', () => {
    it('should have required saveDirectory property', () => {
      // Arrange
      const config: LocalStorageConfiguration = {
        saveDirectory: '/tmp/attachments',
        maxSizeMB: 10
      };

      // Assert
      expect(config.saveDirectory).toBe('/tmp/attachments');
      expect(config.maxSizeMB).toBe(10);
    });
  });

  describe('S3StorageConfiguration', () => {
    it('should have required bucket and optional prefix', () => {
      // Arrange
      const config: S3StorageConfiguration = {
        bucket: 'my-bucket',
        prefix: 'attachments/',
        region: 'us-east-1',
        maxSizeMB: 10
      };

      // Assert
      expect(config.bucket).toBe('my-bucket');
      expect(config.prefix).toBe('attachments/');
      expect(config.region).toBe('us-east-1');
      expect(config.maxSizeMB).toBe(10);
    });

    it('should work without optional properties', () => {
      // Arrange
      const config: S3StorageConfiguration = {
        bucket: 'my-bucket'
      };

      // Assert
      expect(config.bucket).toBe('my-bucket');
      expect(config.prefix).toBeUndefined();
      expect(config.region).toBeUndefined();
      expect(config.maxSizeMB).toBeUndefined();
    });
  });
});