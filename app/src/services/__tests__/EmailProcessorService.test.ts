import { EmailProcessorService } from '../EmailProcessorService';
import { EmailParserService } from '../EmailParserService';
import { PdfValidatorService } from '../PdfValidatorService';
import { StorageStrategySelector } from '../StorageStrategySelector';
import { AttachmentSavePipeline } from '../../pipelines/AttachmentSavePipeline';
import { Email } from '../../models/Email';
import { NotDownloadPathException } from '../../interfaces/IStorageStrategy';

// Mock dos serviços dependentes
jest.mock('../EmailParserService');
jest.mock('../PdfValidatorService');
jest.mock('../StorageStrategySelector');
jest.mock('../../pipelines/AttachmentSavePipeline');
jest.mock('fs/promises');

describe('EmailProcessorService', () => {
  const mockStrategy = {
    validateConfiguration: jest.fn().mockReturnValue(true),
    save: jest.fn().mockResolvedValue('/mock/saved/path/document.pdf')
  };

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup default mocks
    (StorageStrategySelector.validateStorageConfiguration as jest.Mock).mockImplementation(() => {
      // Default: successful validation
    });
    
    (StorageStrategySelector.createStrategy as jest.Mock).mockReturnValue(mockStrategy);
    
    // Mock AttachmentSavePipeline
    const mockSavePipeline = {
      save: jest.fn().mockResolvedValue({
        success: true,
        filename: 'document.pdf',
        savedPath: '/mock/saved/path/document.pdf',
        message: 'Arquivo salvo com sucesso'
      })
    };
    
    (AttachmentSavePipeline as jest.Mock).mockImplementation(() => mockSavePipeline);
  });

  describe('processEmail()', () => {
    it('deve processar email válido sem attachments com sucesso', async () => {
      // Arrange
      const mimeContent = 'From: test@example.com\r\nTo: dest@example.com\r\nSubject: Test\r\n\r\nBody';
      
      const mockEmail: Email = {
        headers: { from: 'test@example.com', to: 'dest@example.com', subject: 'Test' },
        body: 'Body',
        attachments: [],
        metadata: {
          size: mimeContent.length,
          attachmentCount: 0,
          pdfCount: 0,
          processedAt: new Date(),
          processingTimeMs: 50
        }
      };

      (EmailParserService.parseWithValidation as jest.Mock).mockReturnValue(mockEmail);

      // Act
      const result = await EmailProcessorService.processEmail(mimeContent);

      // Assert
      expect(result.success).toBe(true);
      expect(result.email).toEqual(mockEmail);
      expect(result.processingTime).toBeGreaterThanOrEqual(0);
      expect(EmailParserService.parseWithValidation).toHaveBeenCalledWith(mimeContent);
    });

    it('deve processar email com attachment PDF válido', async () => {
      // Arrange
      const mimeContent = 'From: test@example.com\r\nSubject: Test\r\n\r\nBody with PDF';
      
      const mockEmail: Email = {
        headers: { from: 'test@example.com', to: '', subject: 'Test' },
        body: 'Body with PDF',
        attachments: [
          {
            filename: 'document.pdf',
            mimeType: 'application/pdf',
            content: Buffer.from('%PDF-1.4 content').toString('base64'),
            size: 1000,
            isValidPdf: true,
            validationDetails: {
              hasPdfSignature: true,
              mimeTypeValidated: true,
              contentValidated: true,
              messages: ['Validação bem-sucedida']
            }
          }
        ],
        metadata: {
          size: mimeContent.length,
          attachmentCount: 1,
          pdfCount: 1,
          processedAt: new Date(),
          processingTimeMs: 50
        }
      };

      (EmailParserService.parseWithValidation as jest.Mock).mockReturnValue(mockEmail);
      
      // Mock do validator
      const mockValidator = {
        validate: jest.fn((attachment) => {
          attachment.isValidPdf = true;
        })
      };
      
      (PdfValidatorService as jest.Mock).mockImplementation(() => mockValidator);

      // Act
      const result = await EmailProcessorService.processEmail(mimeContent);

      // Assert
      expect(result.success).toBe(true);
      expect(result.email).toEqual(mockEmail);
      expect(result.attachmentSaveResult).toBeDefined();
      expect(result.attachmentSaveResult?.success).toBe(true);
      expect(result.attachmentSaveResult?.filename).toBe('document.pdf');
      expect(result.attachmentSaveResult?.savedPath).toBe('/mock/saved/path/document.pdf');
      expect(result.processingTime).toBeGreaterThanOrEqual(0);
    });

    it('deve retornar erro quando parsing falha', async () => {
      // Arrange
      const mimeContent = 'INVALID';
      
      (EmailParserService.parseWithValidation as jest.Mock).mockImplementation(() => {
        throw new Error('Parse error');
      });

      // Act
      const result = await EmailProcessorService.processEmail(mimeContent);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      expect(result.error).toContain('Parse error');
    });

    it('deve retornar erro quando validação de storage falha', async () => {
      // Arrange
      const mimeContent = 'From: test@example.com\r\nTo: dest@example.com\r\nSubject: Test\r\n\r\nBody';
      
      (StorageStrategySelector.validateStorageConfiguration as jest.Mock).mockImplementation(() => {
        throw new NotDownloadPathException('Configuração de storage ausente');
      });

      // Act
      const result = await EmailProcessorService.processEmail(mimeContent);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      expect(result.error).toContain('Configuração de storage ausente');
    });

    it('deve interromper quando PDF é inválido', async () => {
      // Arrange
      const mimeContent = 'From: test@example.com\r\nSubject: Test\r\n\r\nBody with invalid PDF';
      
      const mockEmail: Email = {
        headers: { from: 'test@example.com', to: '', subject: 'Test' },
        body: 'Body with invalid PDF',
        attachments: [
          {
            filename: 'invalid.pdf',
            mimeType: 'application/pdf',
            content: 'invalid-content',
            size: 1000,
            isValidPdf: false,
            validationDetails: {
              hasPdfSignature: false,
              mimeTypeValidated: false,
              contentValidated: false,
              messages: ['Assinatura PDF (%PDF-) não encontrada']
            }
          }
        ],
        metadata: {
          size: mimeContent.length,
          attachmentCount: 1,
          pdfCount: 0,
          processedAt: new Date(),
          processingTimeMs: 50
        }
      };

      (EmailParserService.parseWithValidation as jest.Mock).mockReturnValue(mockEmail);
      
      // Mock do validator
      const mockValidator = {
        validate: jest.fn((attachment) => {
          attachment.isValidPdf = false;
        })
      };
      
      (PdfValidatorService as jest.Mock).mockImplementation(() => mockValidator);

      // Mock específico do AttachmentSavePipeline para este teste
      const mockSavePipeline = {
        save: jest.fn().mockResolvedValue({
          success: true,
          filename: 'doc1.pdf', // Usa o primeiro PDF do mock
          savedPath: '/mock/saved/path/doc1.pdf',
          message: 'Arquivo salvo com sucesso'
        })
      };
      
      (AttachmentSavePipeline as jest.Mock).mockImplementation(() => mockSavePipeline);

      // Act
      const result = await EmailProcessorService.processEmail(mimeContent);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      expect(result.error).toContain('PDF inválido');
      expect(result.error).toContain('invalid.pdf');
    });

    it('deve processar múltiplos PDFs válidos', async () => {
      // Arrange
      const mimeContent = 'From: test@example.com\r\nSubject: Test\r\n\r\nBody with multiple PDFs';
      
      const mockEmail: Email = {
        headers: { from: 'test@example.com', to: '', subject: 'Test' },
        body: 'Body with multiple PDFs',
        attachments: [
          {
            filename: 'doc1.pdf',
            mimeType: 'application/pdf',
            content: Buffer.from('%PDF-1.4 content1').toString('base64'),
            size: 1000,
            isValidPdf: true,
            validationDetails: {
              hasPdfSignature: true,
              mimeTypeValidated: true,
              contentValidated: true,
              messages: []
            }
          },
          {
            filename: 'doc2.pdf',
            mimeType: 'application/pdf',
            content: Buffer.from('%PDF-1.4 content2').toString('base64'),
            size: 1500,
            isValidPdf: true,
            validationDetails: {
              hasPdfSignature: true,
              mimeTypeValidated: true,
              contentValidated: true,
              messages: []
            }
          }
        ],
        metadata: {
          size: mimeContent.length,
          attachmentCount: 2,
          pdfCount: 2,
          processedAt: new Date(),
          processingTimeMs: 50
        }
      };

      (EmailParserService.parseWithValidation as jest.Mock).mockReturnValue(mockEmail);
      
      // Mock do validator
      const mockValidator = {
        validate: jest.fn((attachment) => {
          attachment.isValidPdf = true;
        })
      };
      
      (PdfValidatorService as jest.Mock).mockImplementation(() => mockValidator);

      // Mock específico do AttachmentSavePipeline para este teste
      const mockSavePipeline = {
        save: jest.fn().mockResolvedValue({
          success: true,
          filename: "doc1.pdf", // Primeiro PDF do mock
          savedPath: "/mock/saved/path/doc1.pdf",
          message: "Arquivo salvo com sucesso"
        })
      };
      
      (AttachmentSavePipeline as jest.Mock).mockImplementation(() => mockSavePipeline);

      // Act
      const result = await EmailProcessorService.processEmail(mimeContent);

      // Assert
      expect(result.success).toBe(true);
      expect(result.email).toEqual(mockEmail);
      expect(result.attachmentSaveResult).toBeDefined();
      expect(result.attachmentSaveResult?.success).toBe(true);
      expect(result.attachmentSaveResult?.filename).toBe('doc1.pdf'); // Salva primeiro PDF válido
    });

    it('deve permitir attachments não-PDF sem validação', async () => {
      // Arrange
      const mimeContent = 'From: test@example.com\r\nSubject: Test\r\n\r\nBody with non-PDF';
      
      const mockEmail: Email = {
        headers: { from: 'test@example.com', to: '', subject: 'Test' },
        body: 'Body with non-PDF',
        attachments: [
          {
            filename: 'document.docx',
            mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
            content: 'base64-content',
            size: 1000,
            isValidPdf: false // Não é PDF
          }
        ],
        metadata: {
          size: mimeContent.length,
          attachmentCount: 1,
          pdfCount: 0,
          processedAt: new Date(),
          processingTimeMs: 50
        }
      };

      (EmailParserService.parseWithValidation as jest.Mock).mockReturnValue(mockEmail);

      // Act
      const result = await EmailProcessorService.processEmail(mimeContent);

      // Assert
      expect(result.success).toBe(true);
      expect(result.email).toEqual(mockEmail);
      expect(result.attachmentSaveResult).toBeDefined();
      expect(result.attachmentSaveResult?.message).toContain('Nenhum PDF válido para salvar');
    });
  });

  describe('processEmailFromFile()', () => {
    it('deve ler arquivo e processar email', async () => {
      // Arrange
      const filePath = '/path/to/email.mime';
      const mimeContent = 'From: test@example.com\r\nSubject: Test\r\n\r\nBody';
      
      const fs = require('fs');
      const readFileSyncSpy = jest.spyOn(fs, 'readFileSync').mockReturnValue(mimeContent);
      
      const mockEmail: Email = {
        headers: { from: 'test@example.com', to: '', subject: 'Test' },
        body: 'Body',
        attachments: [],
        metadata: {
          size: mimeContent.length,
          attachmentCount: 0,
          pdfCount: 0,
          processedAt: new Date(),
          processingTimeMs: 50
        }
      };

      (EmailParserService.parseWithValidation as jest.Mock).mockReturnValue(mockEmail);

      // Act
      const result = await EmailProcessorService.processEmailFromFile(filePath);

      // Assert
      expect(result.success).toBe(true);
      expect(result.email).toEqual(mockEmail);
      expect(readFileSyncSpy).toHaveBeenCalledWith(filePath, 'utf-8');
      
      readFileSyncSpy.mockRestore();
    });

    it('deve retornar erro quando não consegue ler arquivo', async () => {
      // Arrange
      const filePath = '/path/to/nonexistent.mime';
      
      const fs = require('fs');
      const readFileSyncSpy = jest.spyOn(fs, 'readFileSync').mockImplementation(() => {
        throw new Error('ENOENT: no such file');
      });

      // Act
      const result = await EmailProcessorService.processEmailFromFile(filePath);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('Erro ao ler arquivo');
      expect(result.error).toContain('ENOENT');
      
      readFileSyncSpy.mockRestore();
    });
  });
});