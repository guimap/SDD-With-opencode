import { AttachmentSavePipeline } from '../../app/src/services/AttachmentSavePipeline';
import { IAttachmentStorageStrategy } from '../../app/src/interfaces';
import { Attachment } from '../../app/src/models/Attachment';

// Mock da estratégia de storage
class MockStorageStrategy implements IAttachmentStorageStrategy {
  private failNext = false;
  private configValid = true;

  setFailNext(fail: boolean) {
    this.failNext = fail;
  }

  setConfigValid(valid: boolean) {
    this.configValid = valid;
  }

  validateConfig(): void {
    if (!this.configValid) {
      throw new Error('Config invalid');
    }
  }

  async save(_content: string, filename: string): Promise<string> {
    if (this.failNext) {
      throw new Error('Save failed');
    }
    return `/saved/${filename}`;
  }
}

describe('AttachmentSavePipeline - Size Limit Reuse', () => {
  let mockStrategy: MockStorageStrategy;
  const originalEnv = process.env;

  beforeEach(() => {
    jest.resetModules();
    process.env = { ...originalEnv };
    delete process.env.MAX_ATTACHMENT_SIZE_MB;
    mockStrategy = new MockStorageStrategy();
  });

  afterEach(() => {
    process.env = originalEnv;
  });

  describe('constructor with size configuration', () => {
    it('should use explicit size limit parameter', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = '5';
      const pipeline = new AttachmentSavePipeline(mockStrategy, 15);
      
      // Cria um attachment de 12MB (dentro do limite de 15MB do parâmetro)
      const attachment: Attachment = {
        filename: 'test.pdf',
        mimeType: 'application/pdf',
        content: 'base64content',
        size: 12 * 1024 * 1024,
        isValidPdf: true,
        validationDetails: {
          hasPdfSignature: true,
          mimeTypeValidated: true,
          contentValidated: true,
          messages: []
        }
      };

      // Deve processar o attachment porque usa limite de 15MB do parâmetro
      expect(() => pipeline.execute([attachment])).not.toThrow();
    });

    it('should use environment variable when no explicit limit', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = '3';
      const pipeline = new AttachmentSavePipeline(mockStrategy);
      
      const attachment: Attachment = {
        filename: 'large.pdf',
        mimeType: 'application/pdf',
        content: 'base64content',
        size: 5 * 1024 * 1024, // 5MB
        isValidPdf: true,
        validationDetails: {
          hasPdfSignature: true,
          mimeTypeValidated: true,
          contentValidated: true,
          messages: []
        }
      };

      // Deve filtrar o attachment porque excede limite de 3MB do ambiente
      return pipeline.execute([attachment]).then(results => {
        expect(results).toHaveLength(0); // Não salva attachments que excedem o limite
      });
    });

    it('should use default 10MB when no configuration', () => {
      const pipeline = new AttachmentSavePipeline(mockStrategy);
      
      const validAttachment: Attachment = {
        filename: 'valid.pdf',
        mimeType: 'application/pdf',
        content: 'base64content',
        size: 8 * 1024 * 1024, // 8MB - dentro do limite padrão de 10MB
        isValidPdf: true,
        validationDetails: {
          hasPdfSignature: true,
          mimeTypeValidated: true,
          contentValidated: true,
          messages: []
        }
      };

      const oversizeAttachment: Attachment = {
        filename: 'oversize.pdf',
        mimeType: 'application/pdf',
        content: 'base64content',
        size: 12 * 1024 * 1024, // 12MB - acima do limite padrão de 10MB
        isValidPdf: true,
        validationDetails: {
          hasPdfSignature: true,
          mimeTypeValidated: true,
          contentValidated: true,
          messages: []
        }
      };

      return pipeline.execute([validAttachment, oversizeAttachment]).then(results => {
        expect(results).toHaveLength(1);
        expect(results[0].filename).toBe('valid.pdf');
      });
    });
  });

  describe('size limit validation in saveOne', () => {
    it('should throw error for attachment exceeding explicit limit', async () => {
      const pipeline = new AttachmentSavePipeline(mockStrategy, 5); // 5MB limit
      
      const attachment: Attachment = {
        filename: 'large.pdf',
        mimeType: 'application/pdf',
        content: 'base64content',
        size: 8 * 1024 * 1024, // 8MB
        isValidPdf: true,
        validationDetails: {
          hasPdfSignature: true,
          mimeTypeValidated: true,
          contentValidated: true,
          messages: []
        }
      };

      await expect(pipeline.saveOne(attachment)).rejects.toThrow(/excede limite de tamanho/);
    });

    it('should save attachment within size limit', async () => {
      const pipeline = new AttachmentSavePipeline(mockStrategy, 10);
      
      const attachment: Attachment = {
        filename: 'small.pdf',
        mimeType: 'application/pdf',
        content: 'base64content',
        size: 3 * 1024 * 1024, // 3MB
        isValidPdf: true,
        validationDetails: {
          hasPdfSignature: true,
          mimeTypeValidated: true,
          contentValidated: true,
          messages: []
        }
      };

      const result = await pipeline.saveOne(attachment);
      expect(result.success).toBe(true);
      expect(result.savedPath).toBe('/saved/small.pdf');
    });

    it('should use environment configuration for size validation', async () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = '6';
      const pipeline = new AttachmentSavePipeline(mockStrategy);
      
      const attachment: Attachment = {
        filename: 'medium.pdf',
        mimeType: 'application/pdf',
        content: 'base64content',
        size: 7 * 1024 * 1024, // 7MB
        isValidPdf: true,
        validationDetails: {
          hasPdfSignature: true,
          mimeTypeValidated: true,
          contentValidated: true,
          messages: []
        }
      };

      await expect(pipeline.saveOne(attachment)).rejects.toThrow(/7\.00MB.*excede.*6\.00MB/);
    });
  });

  describe('integration with other validations', () => {
    it('should not save invalid PDFs even if within size limit', async () => {
      const pipeline = new AttachmentSavePipeline(mockStrategy, 10);
      
      const invalidPdf: Attachment = {
        filename: 'invalid.pdf',
        mimeType: 'application/pdf',
        content: 'base64content',
        size: 2 * 1024 * 1024, // 2MB - dentro do limite
        isValidPdf: false, // Mas inválido
        validationDetails: {
          hasPdfSignature: false,
          mimeTypeValidated: false,
          contentValidated: false,
          messages: ['Invalid PDF']
        }
      };

      const results = await pipeline.execute([invalidPdf]);
      expect(results).toHaveLength(0);
    });

    it('should not save non-PDF files even if within size limit', async () => {
      const pipeline = new AttachmentSavePipeline(mockStrategy, 10);
      
      const nonPdf: Attachment = {
        filename: 'document.txt',
        mimeType: 'text/plain',
        content: 'base64content',
        size: 1 * 1024 * 1024, // 1MB - dentro do limite
        isValidPdf: false,
        validationDetails: {
          hasPdfSignature: false,
          mimeTypeValidated: false,
          contentValidated: false,
          messages: ['Not a PDF']
        }
      };

      const results = await pipeline.execute([nonPdf]);
      expect(results).toHaveLength(0);
    });

    it('should save only valid PDFs within size limit', async () => {
      const pipeline = new AttachmentSavePipeline(mockStrategy, 10);
      
      const attachments: Attachment[] = [
        {
          filename: 'valid.pdf',
          mimeType: 'application/pdf',
          content: 'base64content',
          size: 5 * 1024 * 1024, // 5MB - válido e dentro do limite
          isValidPdf: true,
          validationDetails: { hasPdfSignature: true, mimeTypeValidated: true, contentValidated: true, messages: [] }
        },
        {
          filename: 'invalid.pdf',
          mimeType: 'application/pdf',
          content: 'base64content',
          size: 3 * 1024 * 1024, // 3MB - dentro do limite mas inválido
          isValidPdf: false,
          validationDetails: { hasPdfSignature: false, mimeTypeValidated: false, contentValidated: false, messages: [] }
        },
        {
          filename: 'oversize.pdf',
          mimeType: 'application/pdf',
          content: 'base64content',
          size: 12 * 1024 * 1024, // 12MB - válido mas acima do limite
          isValidPdf: true,
          validationDetails: { hasPdfSignature: true, mimeTypeValidated: true, contentValidated: true, messages: [] }
        }
      ];

      const results = await pipeline.execute(attachments);
      expect(results).toHaveLength(1);
      expect(results[0].filename).toBe('valid.pdf');
    });
  });
});