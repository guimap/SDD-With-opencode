import { EmailProcessorService } from '../../app/src/services/EmailProcessorService';
import { EmailParserService } from '../../app/src/services/EmailParserService';
import { PdfValidatorService } from '../../app/src/services/PdfValidatorService';
import { Email } from '../../app/src/models/Email';
import * as os from 'os';
import * as fs from 'fs/promises';
import * as path from 'path';
import * as EnvConfig from '../../app/src/config/EnvConfig';

// Mock das dependências
jest.mock('../../app/src/services/EmailParserService');
jest.mock('../../app/src/services/PdfValidatorService');
jest.mock('../../app/src/config/EnvConfig');

const mockEnvConfig = EnvConfig as jest.Mocked<typeof EnvConfig>;

describe('PDF Validation Pipeline (Task 3.2)', () => {
  let mockEmailParserService: jest.Mocked<typeof EmailParserService>;
  let mockPdfValidatorService: jest.Mocked<PdfValidatorService>;
  let tempDir: string;

  beforeEach(async () => {
    jest.clearAllMocks();
    
    // Create temp directory for tests
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'pdf-validation-test-'));
    
    // Mock EnvConfig to provide storage configuration without mutating process.env
    mockEnvConfig.isLocal.mockReturnValue(true);
    mockEnvConfig.isS3.mockReturnValue(false);
    mockEnvConfig.getStorageType.mockReturnValue('local');
    mockEnvConfig.getAttachmentSaveDir.mockReturnValue(tempDir);
    mockEnvConfig.getMaxSizeMB.mockReturnValue(10);
    mockEnvConfig.getMaxSizeBytes.mockReturnValue(10 * 1024 * 1024);
    
    mockEmailParserService = EmailParserService as jest.Mocked<typeof EmailParserService>;
    mockPdfValidatorService = new PdfValidatorService() as jest.Mocked<PdfValidatorService>;
  });

  afterEach(async () => {
    // Cleanup temp directory
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
  });

  // Helper para criar metadata válida
  const createEmailMetadata = (attachmentCount: number, pdfCount: number = 0) => ({
    size: 1000,
    attachmentCount,
    pdfCount,
    processedAt: new Date(),
    processingTimeMs: 100
  });

  describe('Garantir que apenas PDFs válidos sejam enviados para salvamento', () => {
    it('deve processar email com PDF válido sem interromper', async () => {
      // Arrange
      const validPdfContent = Buffer.from('%PDF-1.5\nFake PDF content\n%%EOF').toString('base64');
      const mockEmail: Email = {
        headers: { from: 'test@example.com', to: 'target@example.com', subject: 'Test' },
        body: 'Test body',
        attachments: [{
          filename: 'document.pdf',
          mimeType: 'application/pdf',
          content: validPdfContent,
          size: 1024,
          isValidPdf: false // Será definido pelo validator
        }],
        metadata: createEmailMetadata(1, 1)
      };

      mockEmailParserService.parseWithValidation.mockReturnValue(mockEmail);
      
      // Simula validação bem sucedida
      mockPdfValidatorService.validate.mockImplementation((attachment) => {
        attachment.isValidPdf = true;
        attachment.validationDetails = {
          hasPdfSignature: true,
          mimeTypeValidated: true,
          contentValidated: false,
          messages: ['PDF válido - assinatura encontrada', 'MIME type válido', 'Tamanho dentro do limite']
        };
        return attachment.validationDetails;
      });

      jest.spyOn(PdfValidatorService.prototype, 'validate').mockImplementation(mockPdfValidatorService.validate);

      // Act
      const result = await EmailProcessorService.processEmail('mock-mime-content');

      // Assert
      expect(result.success).toBe(true);
      expect(result.email).toBeDefined();
      expect(result.email!.attachments).toHaveLength(1);
      expect(result.email!.attachments[0].isValidPdf).toBe(true);
    });

    it('deve interromper processamento quando PDF não tem assinatura válida', async () => {
      // Arrange
      const invalidContent = Buffer.from('Not a PDF file').toString('base64');
      const mockEmail: Email = {
        headers: { from: 'test@example.com', to: 'target@example.com', subject: 'Test' },
        body: 'Test body',
        attachments: [{
          filename: 'fake.pdf',
          mimeType: 'application/pdf',
          content: invalidContent,
          size: 1024,
          isValidPdf: false
        }],
        metadata: createEmailMetadata(1, 1)
      };

      mockEmailParserService.parseWithValidation.mockReturnValue(mockEmail);
      
      // Simula validação que falha por falta de assinatura
      mockPdfValidatorService.validate.mockImplementation((attachment) => {
        attachment.isValidPdf = false;
        attachment.validationDetails = {
          hasPdfSignature: false,
          mimeTypeValidated: true,
          contentValidated: false,
          messages: ['Assinatura PDF (%PDF-) não encontrada', 'MIME type válido', 'PDF não considerado válido']
        };
        return attachment.validationDetails;
      });

      jest.spyOn(PdfValidatorService.prototype, 'validate').mockImplementation(mockPdfValidatorService.validate);

      // Act
      const result = await EmailProcessorService.processEmail('mock-mime-content');

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('PDF inválido');
      expect(result.error).toContain('fake.pdf');
    });

    it('deve interromper processamento quando PDF excede limite de tamanho', async () => {
      // Arrange
      const validPdfContent = Buffer.from('%PDF-1.5\nFake PDF content\n%%EOF').toString('base64');
      const mockEmail: Email = {
        headers: { from: 'test@example.com', to: 'target@example.com', subject: 'Test' },
        body: 'Test body',
        attachments: [{
          filename: 'large.pdf',
          mimeType: 'application/pdf',
          content: validPdfContent,
          size: 11 * 1024 * 1024, // 11MB
          isValidPdf: false
        }],
        metadata: createEmailMetadata(1, 1)
      };

      mockEmailParserService.parseWithValidation.mockReturnValue(mockEmail);
      
      // Simula validação que falha por tamanho excedido
      mockPdfValidatorService.validate.mockImplementation((attachment) => {
        attachment.isValidPdf = false;
        attachment.validationDetails = {
          hasPdfSignature: true,
          mimeTypeValidated: true,
          contentValidated: false,
          messages: ['Assinatura PDF (%PDF-) encontrada', 'MIME type válido', 'Tamanho do arquivo (11.00MB) excede o limite de 10.00MB']
        };
        return attachment.validationDetails;
      });

      jest.spyOn(PdfValidatorService.prototype, 'validate').mockImplementation(mockPdfValidatorService.validate);

      // Act
      const result = await EmailProcessorService.processEmail('mock-mime-content');

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('PDF inválido');
      expect(result.error).toContain('large.pdf');
      expect(result.error).toContain('excede o limite');
    });

    it('deve interromper processamento quando PDF tem MIME type inválido', async () => {
      // Arrange
      const validPdfContent = Buffer.from('%PDF-1.5\nFake PDF content\n%%EOF').toString('base64');
      const mockEmail: Email = {
        headers: { from: 'test@example.com', to: 'target@example.com', subject: 'Test' },
        body: 'Test body',
        attachments: [{
          filename: 'document.pdf',
          mimeType: 'text/plain', // MIME type incorreto
          content: validPdfContent,
          size: 1024,
          isValidPdf: false
        }],
        metadata: createEmailMetadata(1, 1)
      };

      mockEmailParserService.parseWithValidation.mockReturnValue(mockEmail);
      
      // Simula validação que falha por MIME type inválido
      mockPdfValidatorService.validate.mockImplementation((attachment) => {
        attachment.isValidPdf = false;
        attachment.validationDetails = {
          hasPdfSignature: true,
          mimeTypeValidated: false,
          contentValidated: false,
          messages: ['Assinatura PDF (%PDF-) encontrada', 'MIME type não reconhecido como PDF: text/plain', 'PDF não considerado válido']
        };
        return attachment.validationDetails;
      });

      jest.spyOn(PdfValidatorService.prototype, 'validate').mockImplementation(mockPdfValidatorService.validate);

      // Act
      const result = await EmailProcessorService.processEmail('mock-mime-content');

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('PDF inválido');
      expect(result.error).toContain('document.pdf');
      expect(result.error).toContain('MIME type não reconhecido');
    });

    it('deve processar múltiplos attachments PDFs válidos', async () => {
      // Arrange
      const validPdfContent = Buffer.from('%PDF-1.5\nFake PDF content\n%%EOF').toString('base64');
      const mockEmail: Email = {
        headers: { from: 'test@example.com', to: 'target@example.com', subject: 'Test' },
        body: 'Test body',
        attachments: [
          {
            filename: 'doc1.pdf',
            mimeType: 'application/pdf',
            content: validPdfContent,
            size: 1024,
            isValidPdf: false
          },
          {
            filename: 'doc2.pdf',
            mimeType: 'application/pdf',
            content: validPdfContent,
            size: 2048,
            isValidPdf: false
          }
        ],
        metadata: createEmailMetadata(2, 2)
      };

      mockEmailParserService.parseWithValidation.mockReturnValue(mockEmail);
      
      // Simula validação bem sucedida para ambos
      mockPdfValidatorService.validate.mockImplementation((attachment) => {
        attachment.isValidPdf = true;
        attachment.validationDetails = {
          hasPdfSignature: true,
          mimeTypeValidated: true,
          contentValidated: false,
          messages: ['PDF válido - todas as validações passaram']
        };
        return attachment.validationDetails;
      });

      jest.spyOn(PdfValidatorService.prototype, 'validate').mockImplementation(mockPdfValidatorService.validate);

      // Act
      const result = await EmailProcessorService.processEmail('mock-mime-content');

      // Assert
      expect(result.success).toBe(true);
      expect(result.email!.attachments).toHaveLength(2);
      expect(result.email!.attachments[0].isValidPdf).toBe(true);
      expect(result.email!.attachments[1].isValidPdf).toBe(true);
    });

    it('deve interromper quando um dos múltiplos PDFs é inválido', async () => {
      // Arrange
      const validPdfContent = Buffer.from('%PDF-1.5\nFake PDF content\n%%EOF').toString('base64');
      const invalidContent = Buffer.from('Not a PDF file').toString('base64');
      const mockEmail: Email = {
        headers: { from: 'test@example.com', to: 'target@example.com', subject: 'Test' },
        body: 'Test body',
        attachments: [
          {
            filename: 'valid.pdf',
            mimeType: 'application/pdf',
            content: validPdfContent,
            size: 1024,
            isValidPdf: false
          },
          {
            filename: 'invalid.pdf',
            mimeType: 'application/pdf',
            content: invalidContent,
            size: 1024,
            isValidPdf: false
          }
        ],
        metadata: createEmailMetadata(2, 2)
      };

      mockEmailParserService.parseWithValidation.mockReturnValue(mockEmail);
      
      // Simula validação: primeiro válido, segundo inválido
      mockPdfValidatorService.validate.mockImplementation((attachment) => {
        if (attachment.filename === 'valid.pdf') {
          attachment.isValidPdf = true;
          attachment.validationDetails = {
            hasPdfSignature: true,
            mimeTypeValidated: true,
            contentValidated: false,
            messages: ['PDF válido']
          };
        } else {
          attachment.isValidPdf = false;
          attachment.validationDetails = {
            hasPdfSignature: false,
            mimeTypeValidated: true,
            contentValidated: false,
            messages: ['Assinatura PDF (%PDF-) não encontrada', 'PDF não considerado válido']
          };
        }
        return attachment.validationDetails;
      });

      jest.spyOn(PdfValidatorService.prototype, 'validate').mockImplementation(mockPdfValidatorService.validate);

      // Act
      const result = await EmailProcessorService.processEmail('mock-mime-content');

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('PDF inválido');
      expect(result.error).toContain('invalid.pdf');
    });

    it('deve permitir attachments não-PDF sem validação', async () => {
      // Arrange
      const mockEmail: Email = {
        headers: { from: 'test@example.com', to: 'target@example.com', subject: 'Test' },
        body: 'Test body',
        attachments: [
          {
            filename: 'document.txt',
            mimeType: 'text/plain',
            content: Buffer.from('Text content').toString('base64'),
            size: 100,
            isValidPdf: false // Não é PDF, não precisa ser validado
          },
          {
            filename: 'image.jpg',
            mimeType: 'image/jpeg',
            content: Buffer.from('JPEG data').toString('base64'),
            size: 500,
            isValidPdf: false
          }
        ],
        metadata: createEmailMetadata(2, 2)
      };

      mockEmailParserService.parseWithValidation.mockReturnValue(mockEmail);

      // Act
      const result = await EmailProcessorService.processEmail('mock-mime-content');

      // Assert
      expect(result.success).toBe(true);
      expect(result.email!.attachments).toHaveLength(2);
      expect(mockPdfValidatorService.validate).not.toHaveBeenCalled();
    });

    it('deve propagar exceção de validação com mensagem padrão XPTO', async () => {
      // Arrange
      const validPdfContent = Buffer.from('%PDF-1.5\nFake PDF content\n%%EOF').toString('base64');
      const mockEmail: Email = {
        headers: { from: 'test@example.com', to: 'target@example.com', subject: 'Test' },
        body: 'Test body',
        attachments: [{
          filename: 'error.pdf',
          mimeType: 'application/pdf',
          content: validPdfContent,
          size: 1024,
          isValidPdf: false
        }],
        metadata: createEmailMetadata(1, 1)
      };

      mockEmailParserService.parseWithValidation.mockReturnValue(mockEmail);
      
      // Simula exceção durante validação
      mockPdfValidatorService.validate.mockImplementation(() => {
        throw new Error('Internal validation error');
      });

      jest.spyOn(PdfValidatorService.prototype, 'validate').mockImplementation(mockPdfValidatorService.validate);

      // Act
      const result = await EmailProcessorService.processEmail('mock-mime-content');

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      expect(result.error).toContain('Internal validation error');
    });
  });
});