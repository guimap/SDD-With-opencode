import { AttachmentSavePipeline } from '../AttachmentSavePipeline';
import { IAttachmentStorageStrategy } from '../../interfaces/IAttachmentStorageStrategy';
import { Attachment } from '../../models/Attachment';
import { NotDownloadPathException } from '../../models/NotDownloadPathException';

// Mock strategy para testes
class MockSuccessStrategy implements IAttachmentStorageStrategy {
  validateConfiguration(): void {
    // Mock sempre válido
  }

  async save(_content: string, filename: string, _overwrite?: boolean): Promise<string> {
    return `/mock/success/${filename}`;
  }
}

class MockFailStrategy implements IAttachmentStorageStrategy {
  validateConfiguration(): void {
    throw new NotDownloadPathException('Mock configuration error');
  }

  async save(_content: string, _filename: string, _overwrite?: boolean): Promise<string> {
    throw new Error('Mock save error');
  }
}

class MockPartialFailStrategy implements IAttachmentStorageStrategy {
  private callCount = 0;

  validateConfiguration(): void {
    // Mock sempre válido
  }

  async save(_content: string, filename: string, _overwrite?: boolean): Promise<string> {
    this.callCount++;
    if (this.callCount === 2) {
      throw new Error('Mock save error on second call');
    }
    return `/mock/success/${filename}`;
  }
}

describe('AttachmentSavePipeline', () => {
  describe('execute', () => {
    it('should save valid PDF attachments successfully', async () => {
      // Arrange
      const strategy = new MockSuccessStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const validPdfAttachment: Attachment = {
        filename: 'document.pdf',
        mimeType: 'application/pdf',
        content: 'base64content',
        size: 1024,
        isValidPdf: true,
        validationDetails: {
          hasPdfSignature: true,
          mimeTypeValidated: true,
          contentValidated: true,
          messages: []
        }
      };

      const attachments = [validPdfAttachment];

      // Act
      const results = await pipeline.execute(attachments);

      // Assert
      expect(results).toHaveLength(1);
      expect(results[0].success).toBe(true);
      expect(results[0].filename).toBe('document.pdf');
      expect(results[0].savedPath).toBe('/mock/success/document.pdf');
      expect(results[0].size).toBe(1024);
    });

    it('should filter non-PDF attachments', async () => {
      // Arrange
      const strategy = new MockSuccessStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const nonPdfAttachment: Attachment = {
        filename: 'document.txt',
        mimeType: 'text/plain',
        content: 'base64content',
        size: 512,
        isValidPdf: false
      };

      const attachments = [nonPdfAttachment];

      // Act
      const results = await pipeline.execute(attachments);

      // Assert
      expect(results).toHaveLength(0);
    });

    it('should filter invalid PDF attachments', async () => {
      // Arrange
      const strategy = new MockSuccessStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const invalidPdfAttachment: Attachment = {
        filename: 'document.pdf',
        mimeType: 'application/pdf',
        content: 'base64content',
        size: 1024,
        isValidPdf: false,
        validationDetails: {
          hasPdfSignature: false,
          mimeTypeValidated: false,
          contentValidated: false,
          messages: ['Invalid PDF signature']
        }
      };

      const attachments = [invalidPdfAttachment];

      // Act
      const results = await pipeline.execute(attachments);

      // Assert
      expect(results).toHaveLength(0);
    });

    it('should throw error when storage configuration validation fails', async () => {
      // Arrange
      const strategy = new MockFailStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const validPdfAttachment: Attachment = {
        filename: 'document.pdf',
        mimeType: 'application/pdf',
        content: 'base64content',
        size: 1024,
        isValidPdf: true
      };

      const attachments = [validPdfAttachment];

      // Act & Assert
      await expect(pipeline.execute(attachments)).rejects.toThrow('Mock configuration error');
    });

    it('should interrupt pipeline when save fails and throw error', async () => {
      // Arrange
      const strategy = new MockPartialFailStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const attachment1: Attachment = {
        filename: 'document1.pdf',
        mimeType: 'application/pdf',
        content: 'base64content1',
        size: 1024,
        isValidPdf: true
      };

      const attachment2: Attachment = {
        filename: 'document2.pdf',
        mimeType: 'application/pdf',
        content: 'base64content2',
        size: 2048,
        isValidPdf: true
      };

      const attachments = [attachment1, attachment2];

      // Act & Assert
      await expect(pipeline.execute(attachments)).rejects.toThrow('Falha ao salvar attachment "document2.pdf": Mock save error on second call');
    });

    it('should process .pdf extension files even with different mimeType', async () => {
      // Arrange
      const strategy = new MockSuccessStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const pdfWithDifferentMimeType: Attachment = {
        filename: 'document.pdf',
        mimeType: 'application/octet-stream',
        content: 'base64content',
        size: 1024,
        isValidPdf: true
      };

      const attachments = [pdfWithDifferentMimeType];

      // Act
      const results = await pipeline.execute(attachments);

      // Assert
      expect(results).toHaveLength(1);
      expect(results[0].success).toBe(true);
      expect(results[0].filename).toBe('document.pdf');
    });
  });

  describe('saveOne', () => {
    it('should save single valid PDF attachment', async () => {
      // Arrange
      const strategy = new MockSuccessStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const validPdfAttachment: Attachment = {
        filename: 'document.pdf',
        mimeType: 'application/pdf',
        content: 'base64content',
        size: 1024,
        isValidPdf: true
      };

      // Act
      const result = await pipeline.saveOne(validPdfAttachment);

      // Assert
      expect(result.success).toBe(true);
      expect(result.filename).toBe('document.pdf');
      expect(result.savedPath).toBe('/mock/success/document.pdf');
    });

    it('should throw error for non-PDF attachment', async () => {
      // Arrange
      const strategy = new MockSuccessStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const nonPdfAttachment: Attachment = {
        filename: 'document.txt',
        mimeType: 'text/plain',
        content: 'base64content',
        size: 512,
        isValidPdf: false
      };

      // Act & Assert
      await expect(pipeline.saveOne(nonPdfAttachment)).rejects.toThrow('Attachment "document.txt" não é PDF');
    });

    it('should throw error for invalid PDF attachment', async () => {
      // Arrange
      const strategy = new MockSuccessStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const invalidPdfAttachment: Attachment = {
        filename: 'document.pdf',
        mimeType: 'application/pdf',
        content: 'base64content',
        size: 1024,
        isValidPdf: false
      };

      // Act & Assert
      await expect(pipeline.saveOne(invalidPdfAttachment)).rejects.toThrow('Attachment "document.pdf" não passou na validação PDF');
    });

    it('should return error result when save fails', async () => {
      // Arrange
      const strategy = new MockFailStrategy();
      strategy.validateConfiguration = () => {}; // Bypass config validation for this test
      strategy.save = async () => { throw new Error('Save failed'); };
      
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const validPdfAttachment: Attachment = {
        filename: 'document.pdf',
        mimeType: 'application/pdf',
        content: 'base64content',
        size: 1024,
        isValidPdf: true
      };

      // Act
      const result = await pipeline.saveOne(validPdfAttachment);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toBe('Save failed');
      expect(result.savedPath).toBe('');
    });
  });
});