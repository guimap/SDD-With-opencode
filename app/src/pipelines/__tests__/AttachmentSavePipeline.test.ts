import { AttachmentSavePipeline } from '../../pipelines/AttachmentSavePipeline';
import { Attachment } from '../../models/Attachment';
import { IStorageStrategy, NotDownloadPathException } from '../../interfaces/IStorageStrategy';
import { StorageStrategySelector } from '../../services/StorageStrategySelector';

// Mock StorageStrategySelector
jest.mock('../../services/StorageStrategySelector');
const mockedSelector = StorageStrategySelector as jest.Mocked<typeof StorageStrategySelector>;

describe('AttachmentSavePipeline', () => {
  const originalEnv = process.env;
  
  // Mock strategy implementation
  const mockStrategy: jest.Mocked<IStorageStrategy> = {
    save: jest.fn(),
    validateConfiguration: jest.fn()
  };

  beforeEach(() => {
    // Reset environment
    process.env = { ...originalEnv };
    delete process.env.MAX_ATTACHMENT_SIZE_MB;
    
    // Reset mocks
    jest.clearAllMocks();
    mockedSelector.selectStrategy.mockReturnValue(mockStrategy);
    mockStrategy.save.mockResolvedValue('/mock/path/test.pdf');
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
    isValidPdf: false
  });

  describe('constructor', () => {
    it('should use provided strategy', () => {
      const pipeline = new AttachmentSavePipeline(mockStrategy);
      expect(pipeline).toBeInstanceOf(AttachmentSavePipeline);
      expect(mockedSelector.selectStrategy).not.toHaveBeenCalled();
    });

    it('should auto-select strategy when none provided', () => {
      const pipeline = new AttachmentSavePipeline();
      expect(pipeline).toBeInstanceOf(AttachmentSavePipeline);
      expect(mockedSelector.selectStrategy).toHaveBeenCalled();
    });

    it('should use default 10MB limit when MAX_ATTACHMENT_SIZE_MB not set', () => {
      const pipeline = new AttachmentSavePipeline(mockStrategy);
      expect((pipeline as any).maxSizeMB).toBe(10);
    });

    it('should use configured limit when MAX_ATTACHMENT_SIZE_MB is set', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = '5';
      const pipeline = new AttachmentSavePipeline(mockStrategy);
      expect((pipeline as any).maxSizeMB).toBe(5);
    });

    it('should fallback to 10MB when invalid value is configured', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = 'invalid';
      const pipeline = new AttachmentSavePipeline(mockStrategy);
      expect((pipeline as any).maxSizeMB).toBe(10);
    });
  });

  describe('processAttachments', () => {
    it('should save valid PDF attachments successfully', async () => {
      const pipeline = new AttachmentSavePipeline(mockStrategy);
      const attachments = [createValidPdfAttachment('test.pdf', 1024 * 1024)];
      
      const result = await pipeline.processAttachments(attachments);
      
      expect(result.success).toBe(true);
      expect(result.savedAttachments).toHaveLength(1);
      expect(result.savedAttachments![0]).toEqual({
        filename: 'test.pdf',
        savedPath: '/mock/path/test.pdf',
        size: 1024 * 1024
      });
      
      expect(mockStrategy.save).toHaveBeenCalledWith(
        'dGVzdCBkYXRh',
        'test.pdf',
        true
      );
    });

    it('should return success with empty list when no valid PDFs found', async () => {
      const pipeline = new AttachmentSavePipeline(mockStrategy);
      const attachments = [createInvalidAttachment()];
      
      const result = await pipeline.processAttachments(attachments);
      
      expect(result.success).toBe(true);
      expect(result.savedAttachments).toHaveLength(0);
      expect(mockStrategy.save).not.toHaveBeenCalled();
    });

    it('should reject attachments exceeding size limit', async () => {
      const pipeline = new AttachmentSavePipeline(mockStrategy);
      const largeAttachment = createValidPdfAttachment('large.pdf', 15 * 1024 * 1024); // 15MB
      
      const result = await pipeline.processAttachments([largeAttachment]);
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('excede limite de 10MB');
      expect(mockStrategy.save).not.toHaveBeenCalled();
    });

    it('should respect configured size limit', async () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = '2';
      const pipeline = new AttachmentSavePipeline(mockStrategy);
      const attachment = createValidPdfAttachment('test.pdf', 3 * 1024 * 1024); // 3MB
      
      const result = await pipeline.processAttachments([attachment]);
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('excede limite de 2MB');
    });

    it('should stop processing on first save failure', async () => {
      const pipeline = new AttachmentSavePipeline(mockStrategy);
      const attachments = [
        createValidPdfAttachment('first.pdf'),
        createValidPdfAttachment('second.pdf')
      ];
      
      mockStrategy.save.mockRejectedValueOnce(new Error('Storage full'));
      
      const result = await pipeline.processAttachments(attachments);
      
      expect(result.success).toBe(false);
      expect(result.error).toContain('Falha ao salvar attachment first.pdf: Storage full');
      expect(mockStrategy.save).toHaveBeenCalledTimes(1);
    });

    it('should handle multiple successful saves', async () => {
      const pipeline = new AttachmentSavePipeline(mockStrategy);
      const attachments = [
        createValidPdfAttachment('first.pdf'),
        createValidPdfAttachment('second.pdf')
      ];
      
      mockStrategy.save
        .mockResolvedValueOnce('/path/first.pdf')
        .mockResolvedValueOnce('/path/second.pdf');
      
      const result = await pipeline.processAttachments(attachments);
      
      expect(result.success).toBe(true);
      expect(result.savedAttachments).toHaveLength(2);
      expect(mockStrategy.save).toHaveBeenCalledTimes(2);
    });
  });

  describe('createWithValidation', () => {
    it('should create pipeline after validating configuration', () => {
      mockedSelector.validateStorageConfiguration.mockImplementation(() => {});
      
      const pipeline = AttachmentSavePipeline.createWithValidation();
      
      expect(pipeline).toBeInstanceOf(AttachmentSavePipeline);
      expect(mockedSelector.validateStorageConfiguration).toHaveBeenCalled();
    });

    it('should throw when configuration validation fails', () => {
      mockedSelector.validateStorageConfiguration.mockImplementation(() => {
        throw new NotDownloadPathException('No storage configured');
      });
      
      expect(() => {
        AttachmentSavePipeline.createWithValidation();
      }).toThrow('No storage configured');
    });
  });
});