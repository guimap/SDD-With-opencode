import { AttachmentSavePipeline } from '../../pipelines/AttachmentSavePipeline';
import { IAttachmentStorageStrategy } from '../../interfaces/IAttachmentStorageStrategy';
import { Attachment } from '../../models/Attachment';
import { NotDownloadPathException } from '../../interfaces/IStorageStrategy';

// Mock strategy para testes
class MockSuccessStrategy implements IAttachmentStorageStrategy {
  validateConfiguration(): boolean {
    return true;
  }

  async save(filename: string, _content: string, _overwrite?: boolean): Promise<string> {
    return `/mock/success/${filename}`;
  }
}

class MockFailStrategy implements IAttachmentStorageStrategy {
  validateConfiguration(): boolean {
    throw new NotDownloadPathException('Mock configuration error');
  }

  async save(_filename: string, _content: string, _overwrite?: boolean): Promise<string> {
    throw new Error('Mock save error');
  }
}

class MockPartialFailStrategy implements IAttachmentStorageStrategy {
  private callCount = 0;

  validateConfiguration(): boolean {
    return true;
  }

  async save(filename: string, _content: string, _overwrite?: boolean): Promise<string> {
    this.callCount++;
    if (this.callCount === 2) {
      throw new Error('Mock save error on second call');
    }
    return `/mock/success/${filename}`;
  }
}

describe('AttachmentSavePipeline', () => {
  describe('constructor', () => {
    it('should validate strategy configuration on initialization', () => {
      const strategy = new MockSuccessStrategy();
      const spy = jest.spyOn(strategy, 'validateConfiguration');
      
      new AttachmentSavePipeline(strategy);
      
      expect(spy).toHaveBeenCalledTimes(1);
    });

    it('should throw if strategy configuration is invalid', () => {
      const strategy = new MockFailStrategy();
      
      expect(() => new AttachmentSavePipeline(strategy)).toThrow('Mock configuration error');
    });
  });

  describe('save', () => {
    it('should save single attachment successfully', async () => {
      const strategy = new MockSuccessStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const result = await pipeline.save('test.pdf', 'base64content');
      
      expect(result).toEqual({
        success: true,
        filename: 'test.pdf',
        savedPath: '/mock/success/test.pdf',
        message: 'Arquivo salvo com sucesso'
      });
    });

    it('should handle save errors gracefully', async () => {
      const strategy = new MockSuccessStrategy();
      // Override save method to throw error
      strategy.save = jest.fn().mockRejectedValue(new Error('Save error'));
      
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const result = await pipeline.save('test.pdf', 'base64content');
      
      expect(result).toEqual({
        success: false,
        filename: 'test.pdf',
        savedPath: '',
        error: 'Save error'
      });
    });
  });

  describe('saveMultiple', () => {
    it('should save multiple valid PDF attachments successfully', async () => {
      const strategy = new MockSuccessStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const validPdfAttachment1: Attachment = {
        filename: 'document1.pdf',
        mimeType: 'application/pdf',
        content: 'base64content1',
        size: 1024,
        isValidPdf: true,
        validationDetails: {
          hasPdfSignature: true,
          mimeTypeValidated: true,
          contentValidated: true,
          messages: []
        }
      };

      const validPdfAttachment2: Attachment = {
        filename: 'document2.pdf',
        mimeType: 'application/pdf',
        content: 'base64content2',
        size: 2048,
        isValidPdf: true,
        validationDetails: {
          hasPdfSignature: true,
          mimeTypeValidated: true,
          contentValidated: true,
          messages: []
        }
      };
      
      const attachments = [validPdfAttachment1, validPdfAttachment2];
      
      const results = await pipeline.saveMultiple(attachments);
      
      expect(results).toHaveLength(2);
      expect(results[0]).toEqual({
        success: true,
        filename: 'document1.pdf',
        savedPath: '/mock/success/document1.pdf',
        message: 'Arquivo salvo com sucesso'
      });
      expect(results[1]).toEqual({
        success: true,
        filename: 'document2.pdf',
        savedPath: '/mock/success/document2.pdf',
        message: 'Arquivo salvo com sucesso'
      });
    });

    it('should stop processing on first save error', async () => {
      const strategy = new MockPartialFailStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const validPdfAttachment1: Attachment = {
        filename: 'document1.pdf',
        mimeType: 'application/pdf',
        content: 'base64content1',
        size: 1024,
        isValidPdf: true,
        validationDetails: {
          hasPdfSignature: true,
          mimeTypeValidated: true,
          contentValidated: true,
          messages: []
        }
      };

      const validPdfAttachment2: Attachment = {
        filename: 'document2.pdf',
        mimeType: 'application/pdf',
        content: 'base64content2',
        size: 2048,
        isValidPdf: true,
        validationDetails: {
          hasPdfSignature: true,
          mimeTypeValidated: true,
          contentValidated: true,
          messages: []
        }
      };

      const validPdfAttachment3: Attachment = {
        filename: 'document3.pdf',
        mimeType: 'application/pdf',
        content: 'base64content3',
        size: 3072,
        isValidPdf: true,
        validationDetails: {
          hasPdfSignature: true,
          mimeTypeValidated: true,
          contentValidated: true,
          messages: []
        }
      };
      
      const attachments = [validPdfAttachment1, validPdfAttachment2, validPdfAttachment3];
      
      const results = await pipeline.saveMultiple(attachments);
      
      expect(results).toHaveLength(2); // Should stop after error
      expect(results[0].success).toBe(true);
      expect(results[1].success).toBe(false);
      expect(results[1].error).toBe('Mock save error on second call');
    });

    it('should handle empty attachments array', async () => {
      const strategy = new MockSuccessStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const results = await pipeline.saveMultiple([]);
      
      expect(results).toEqual([]);
    });

    it('should handle attachments with minimal data', async () => {
      const strategy = new MockSuccessStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const minimalAttachment: Attachment = {
        filename: 'minimal.pdf',
        content: 'minimal_content',
        mimeType: 'application/pdf',
        size: 100,
        isValidPdf: true,
        validationDetails: {
          hasPdfSignature: true,
          mimeTypeValidated: true,
          contentValidated: true,
          messages: []
        }
      };
      
      const results = await pipeline.saveMultiple([minimalAttachment]);
      
      expect(results).toHaveLength(1);
      expect(results[0].success).toBe(true);
      expect(results[0].filename).toBe('minimal.pdf');
    });
  });
});
