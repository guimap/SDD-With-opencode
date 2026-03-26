import { AttachmentSavePipeline } from '../../pipelines/AttachmentSavePipeline';
import { Attachment } from '../../models/Attachment';
import { IAttachmentStorageStrategy } from '../../interfaces/IAttachmentStorageStrategy';

describe('AttachmentSavePipeline', () => {
  const originalEnv = process.env;
  
  // Mock strategy implementation
  const mockStrategy: jest.Mocked<IAttachmentStorageStrategy> = {
    save: jest.fn(),
    validateConfiguration: jest.fn()
  };

  beforeEach(() => {
    // Reset environment
    process.env = { ...originalEnv };
    delete process.env.MAX_ATTACHMENT_SIZE_MB;
    
    // Reset mocks
    jest.clearAllMocks();
    mockStrategy.save.mockResolvedValue('/mock/path/test.pdf');
    mockStrategy.validateConfiguration.mockReturnValue(true);
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  const createValidPdfAttachment = (filename = 'test.pdf', size = 1024 * 1024): Attachment => ({
    filename,
    mimeType: 'application/pdf',
    content: 'dGVzdCBkYXRh', // "test data" in base64
    size,
    isValidPdf: true,
    validationDetails: {
      hasPdfSignature: true,
      mimeTypeValidated: true,
      contentValidated: true,
      messages: []
    }
  });

  const createInvalidAttachment = (filename = 'invalid.txt'): Attachment => ({
    filename,
    mimeType: 'text/plain',
    content: 'dGVzdCBkYXRh',
    size: 1024,
    isValidPdf: false,
    validationDetails: {
      hasPdfSignature: false,
      mimeTypeValidated: false,
      contentValidated: false,
      messages: ['Not a PDF file']
    }
  });

  describe('Constructor', () => {
    it('should call validateConfiguration on strategy', () => {
      new AttachmentSavePipeline(mockStrategy);
      expect(mockStrategy.validateConfiguration).toHaveBeenCalledTimes(1);
    });

    it('should throw if strategy validation fails', () => {
      const errorStrategy = { ...mockStrategy };
      errorStrategy.validateConfiguration = jest.fn().mockImplementation(() => {
        throw new Error('Configuration invalid');
      });

      expect(() => new AttachmentSavePipeline(errorStrategy)).toThrow('Configuration invalid');
    });
  });

  describe('save', () => {
    it('should save a single attachment successfully', async () => {
      const pipeline = new AttachmentSavePipeline(mockStrategy);
      
      const result = await pipeline.save('test.pdf', 'dGVzdA==');
      
      expect(mockStrategy.save).toHaveBeenCalledWith('test.pdf', 'dGVzdA==');
      expect(result).toEqual({
        success: true,
        filename: 'test.pdf',
        savedPath: '/mock/path/test.pdf',
        message: 'Arquivo salvo com sucesso'
      });
    });

    it('should handle save failure gracefully', async () => {
      const errorStrategy = { ...mockStrategy };
      errorStrategy.save = jest.fn().mockRejectedValue(new Error('Save failed'));
      
      const pipeline = new AttachmentSavePipeline(errorStrategy);
      
      const result = await pipeline.save('test.pdf', 'dGVzdA==');
      
      expect(result).toEqual({
        success: false,
        filename: 'test.pdf',
        savedPath: '',
        error: 'Save failed'
      });
    });

    it('should handle unknown error types', async () => {
      const errorStrategy = { ...mockStrategy };
      errorStrategy.save = jest.fn().mockRejectedValue('Unknown error');
      
      const pipeline = new AttachmentSavePipeline(errorStrategy);
      
      const result = await pipeline.save('test.pdf', 'dGVzdA==');
      
      expect(result).toEqual({
        success: false,
        filename: 'test.pdf',
        savedPath: '',
        error: 'Erro desconhecido'
      });
    });
  });

  describe('saveMultiple', () => {
    it('should save multiple attachments successfully', async () => {
      const pipeline = new AttachmentSavePipeline(mockStrategy);
      const attachments = [
        createValidPdfAttachment('file1.pdf'),
        createValidPdfAttachment('file2.pdf')
      ];

      mockStrategy.save
        .mockResolvedValueOnce('/mock/path/file1.pdf')
        .mockResolvedValueOnce('/mock/path/file2.pdf');
      
      const results = await pipeline.saveMultiple(attachments);
      
      expect(mockStrategy.save).toHaveBeenCalledTimes(2);
      expect(mockStrategy.save).toHaveBeenNthCalledWith(1, 'file1.pdf', 'dGVzdCBkYXRh');
      expect(mockStrategy.save).toHaveBeenNthCalledWith(2, 'file2.pdf', 'dGVzdCBkYXRh');
      
      expect(results).toHaveLength(2);
      expect(results[0].success).toBe(true);
      expect(results[1].success).toBe(true);
    });

    it('should stop on first failure and return partial results', async () => {
      const pipeline = new AttachmentSavePipeline(mockStrategy);
      const attachments = [
        createValidPdfAttachment('file1.pdf'),
        createValidPdfAttachment('file2.pdf'),
        createValidPdfAttachment('file3.pdf')
      ];

      mockStrategy.save
        .mockResolvedValueOnce('/mock/path/file1.pdf')
        .mockRejectedValueOnce(new Error('Save failed'))
        .mockResolvedValueOnce('/mock/path/file3.pdf');
      
      const results = await pipeline.saveMultiple(attachments);
      
      expect(mockStrategy.save).toHaveBeenCalledTimes(2); // Should stop after failure
      expect(results).toHaveLength(2);
      expect(results[0].success).toBe(true);
      expect(results[1].success).toBe(false);
      expect(results[1].error).toBe('Save failed');
    });

    it('should return empty array for empty input', async () => {
      const pipeline = new AttachmentSavePipeline(mockStrategy);
      
      const results = await pipeline.saveMultiple([]);
      
      expect(results).toEqual([]);
      expect(mockStrategy.save).not.toHaveBeenCalled();
    });

    it('should handle attachment with missing properties gracefully', async () => {
      const pipeline = new AttachmentSavePipeline(mockStrategy);
      const attachments = [{
        filename: 'test.pdf',
        content: 'dGVzdA=='
      }] as Attachment[];

      const results = await pipeline.saveMultiple(attachments);
      
      expect(mockStrategy.save).toHaveBeenCalledWith('test.pdf', 'dGVzdA==');
      expect(results).toHaveLength(1);
      expect(results[0].success).toBe(true);
    });
  });
});
