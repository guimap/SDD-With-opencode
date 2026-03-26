import { EmailProcessorService } from '../EmailProcessorService';
import { EmailParserService } from '../EmailParserService';
import { PdfValidatorService } from '../PdfValidatorService';
import { AttachmentStorageFactory } from '../AttachmentStorageFactory';
import { Email } from '../../models/Email';
import { NotDownloadPathException } from '../../models/NotDownloadPathException';

// Mock dos serviços dependentes
jest.mock('../EmailParserService');
jest.mock('../PdfValidatorService');
jest.mock('../AttachmentStorageFactory');
jest.mock('fs/promises');

describe('EmailProcessorService', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup default mocks for storage functionality
    (AttachmentStorageFactory.validateStorageConfiguration as jest.Mock).mockImplementation(() => {
      // Default: successful validation
    });
    
    const defaultMockStrategy = {
      validateConfiguration: jest.fn(),
      save: jest.fn().mockResolvedValue('/mock/default/path/file.pdf')
    };
    
    (AttachmentStorageFactory.createStrategy as jest.Mock).mockReturnValue(defaultMockStrategy);
  });

  describe('processEmail()', () => {
    it('deve processar email válido com sucesso', async () => {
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

    it('deve processar email com attachment PDF e validá-lo', async () => {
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
            isValidPdf: false, // Será atualizado pelo validator
            validationDetails: {
              hasPdfSignature: false,
              mimeTypeValidated: false,
              contentValidated: false,
              messages: []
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
          attachment.isValidPdf = true;
          attachment.validationDetails = {
            hasPdfSignature: true,
            mimeTypeValidated: true,
            contentValidated: false,
            messages: ['PDF válido']
          };
          return attachment.validationDetails;
        })
      };
      (PdfValidatorService as jest.Mock).mockImplementation(() => mockValidator);

      // Act
      const result = await EmailProcessorService.processEmail(mimeContent);

      // Assert
      expect(result.success).toBe(true);
      expect(result.email).toBeDefined();
      expect(result.email?.attachments[0].isValidPdf).toBe(true);
      expect(mockValidator.validate).toHaveBeenCalled();
    });

    it('deve retornar erro quando parsing falha', async () => {
      // Arrange
      const mimeContent = 'MALFORMED MIME CONTENT';
      
      (EmailParserService.parseWithValidation as jest.Mock).mockImplementation(() => {
        throw new Error('Erro XPTO ocorrido, DEVEMOS lidar com exceção: Email malformado');
      });

      // Act
      const result = await EmailProcessorService.processEmail(mimeContent);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      expect(result.error).toContain('Email malformado');
      expect(result.details).toBeDefined();
      expect(result.processingTime).toBeGreaterThan(0);
    });

    it('deve adicionar padrão de erro quando exceção não contém a mensagem esperada', async () => {
      // Arrange
      const mimeContent = 'INVALID';
      
      (EmailParserService.parseWithValidation as jest.Mock).mockImplementation(() => {
        throw new Error('Erro genérico');
      });

      // Act
      const result = await EmailProcessorService.processEmail(mimeContent);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      expect(result.error).toContain('Erro genérico');
    });

    it('deve lidar com exceção não-Error', async () => {
      // Arrange
      const mimeContent = 'INVALID';
      
      (EmailParserService.parseWithValidation as jest.Mock).mockImplementation(() => {
        throw 'String error';
      });

      // Act
      const result = await EmailProcessorService.processEmail(mimeContent);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      expect(result.error).toContain('String error');
      expect(result.details).toBeUndefined(); // String não tem stack
    });
  });

  describe('processEmailSync()', () => {
    it('deve processar email de forma síncrona', () => {
      // Arrange
      const mimeContent = 'From: test@example.com\r\nSubject: Test\r\n\r\nBody';
      
      const mockEmail: Email = {
        headers: { from: 'test@example.com', to: '', subject: 'Test' },
        body: 'Body',
        attachments: [],
        metadata: {
          size: mimeContent.length,
          attachmentCount: 0,
          pdfCount: 0,
          processedAt: new Date(),
          processingTimeMs: 30
        }
      };

      (EmailParserService.parseWithValidation as jest.Mock).mockReturnValue(mockEmail);

      // Act
      const result = EmailProcessorService.processEmailSync(mimeContent);

      // Assert
      expect(result.success).toBe(true);
      expect(result.email).toEqual(mockEmail);
      expect(result.processingTime).toBeGreaterThanOrEqual(0);
    });

    it('deve retornar erro quando parsing falha', () => {
      // Arrange
      const mimeContent = 'INVALID';
      
      (EmailParserService.parseWithValidation as jest.Mock).mockImplementation(() => {
        throw new Error('Parse error');
      });

      // Act
      const result = EmailProcessorService.processEmailSync(mimeContent);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
    });
  });

  describe('processEmailFromFile()', () => {
    it('deve ler arquivo e processar email', async () => {
      // Arrange
      const filePath = '/path/to/email.mime';
      const mimeContent = 'From: test@example.com\r\nSubject: Test\r\n\r\nBody';
      
      const mockEmail: Email = {
        headers: { from: 'test@example.com', to: '', subject: 'Test' },
        body: 'Body',
        attachments: [],
        metadata: {
          size: mimeContent.length,
          attachmentCount: 0,
          pdfCount: 0,
          processedAt: new Date(),
          processingTimeMs: 30
        }
      };

      // Mock fs.readFile
      const fs = require('fs/promises');
      fs.readFile = jest.fn().mockResolvedValue(mimeContent);

      (EmailParserService.parseWithValidation as jest.Mock).mockReturnValue(mockEmail);

      // Act
      const result = await EmailProcessorService.processEmailFromFile(filePath);

      // Assert
      expect(result.success).toBe(true);
      expect(result.email).toBeDefined();
      expect(fs.readFile).toHaveBeenCalledWith(filePath, 'utf-8');
    });

    it('deve retornar erro "Arquivo não encontrado" quando arquivo não existe', async () => {
      // Arrange
      const filePath = '/path/inexistente.mime';
      
      // Mock fs.readFile com erro ENOENT
      const fs = require('fs/promises');
      const error = new Error('ENOENT: no such file or directory');
      (error as any).code = 'ENOENT';
      fs.readFile = jest.fn().mockRejectedValue(error);

      // Act
      const result = await EmailProcessorService.processEmailFromFile(filePath);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toBe('Arquivo não encontrado');
      expect(result.details).toContain(filePath);
      expect(result.details).toContain('não existe ou não pode ser acessado');
    });

    it('deve retornar erro genérico para outros erros de leitura', async () => {
      // Arrange
      const filePath = '/path/to/email.mime';
      
      // Mock fs.readFile com erro genérico
      const fs = require('fs/promises');
      fs.readFile = jest.fn().mockRejectedValue(new Error('Permission denied'));

      // Act
      const result = await EmailProcessorService.processEmailFromFile(filePath);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      expect(result.error).toContain('Permission denied');
    });
  });

  describe('Cenário: validar tamanho máximo do email', () => {
    it('deve rejeitar email maior que 10MB', async () => {
      // Arrange
      const largeMimeContent = 'x'.repeat(11 * 1024 * 1024); // 11MB
      
      (EmailParserService.parseWithValidation as jest.Mock).mockImplementation(() => {
        throw new Error('Arquivo MIME excede limite de 10MB');
      });

      // Act
      const result = await EmailProcessorService.processEmail(largeMimeContent);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
    });
  });

  describe('Cenário: validar encoding do arquivo', () => {
    it('deve retornar erro quando encoding não é UTF-8', async () => {
      // Arrange
      const invalidContent = 'INVALID ENCODING CONTENT';
      
      (EmailParserService.parseWithValidation as jest.Mock).mockImplementation(() => {
        throw new Error('Erro de encoding: arquivo não pode ser lido como UTF-8');
      });

      // Act
      const result = await EmailProcessorService.processEmail(invalidContent);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
    });
  });

  describe('processEmail() with attachment save pipeline', () => {
    // Backup original environment variables
    const originalEnv = process.env;

    beforeEach(() => {
      // Setup environment for storage tests
      process.env = { ...originalEnv };
      process.env.ATTACHMENT_SAVE_DIR = '/tmp/test-attachments';
      
      // Clear all existing mocks
      jest.clearAllMocks();
      
      // Mock storage factory with specific behavior for this test suite
      (AttachmentStorageFactory.validateStorageConfiguration as jest.Mock).mockImplementation(() => {
        // Mock successful validation
      });
      
      const mockStrategy = {
        validateConfiguration: jest.fn(),
        save: jest.fn().mockResolvedValue('/mock/saved/path/document.pdf')
      };
      
      (AttachmentStorageFactory.createStrategy as jest.Mock).mockReturnValue(mockStrategy);
    });

    afterAll(() => {
      // Restore original environment
      process.env = originalEnv;
    });

    it('should save valid PDF attachments and include save results', async () => {
      // Arrange
      const mimeContent = 'From: test@example.com\r\nSubject: Test\r\n\r\nBody with PDF';
      
      const mockEmail: Email = {
        headers: { from: 'test@example.com', to: 'dest@example.com', subject: 'Test' },
        body: 'Body',
        attachments: [
          {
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

      // Act
      const result = await EmailProcessorService.processEmail(mimeContent);

      // Assert
      expect(result.success).toBe(true);
      expect(result.email).toEqual(mockEmail);
      expect(result.attachmentSaveResults).toBeDefined();
      expect(result.attachmentSaveResults).toHaveLength(1);
      expect(result.attachmentSaveResults![0].success).toBe(true);
      expect(result.attachmentSaveResults![0].filename).toBe('document.pdf');
      expect(result.attachmentSaveResults![0].savedPath).toBe('/mock/saved/path/document.pdf');
      expect(AttachmentStorageFactory.validateStorageConfiguration).toHaveBeenCalled();
    });

    it('should fail when storage configuration is invalid', async () => {
      // Arrange
      (AttachmentStorageFactory.validateStorageConfiguration as jest.Mock).mockImplementation(() => {
        throw new NotDownloadPathException('ATTACHMENT_SAVE_DIR not configured');
      });

      const mimeContent = 'From: test@example.com\r\nSubject: Test\r\n\r\nBody';

      // Act
      const result = await EmailProcessorService.processEmail(mimeContent);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      expect(result.error).toContain('ATTACHMENT_SAVE_DIR not configured');
    });

    it('should fail when attachment save pipeline throws error', async () => {
      // Arrange
      const mimeContent = 'From: test@example.com\r\nSubject: Test\r\n\r\nBody with PDF';
      
      const mockEmail: Email = {
        headers: { from: 'test@example.com', to: 'dest@example.com', subject: 'Test' },
        body: 'Body',
        attachments: [
          {
            filename: 'document.pdf',
            mimeType: 'application/pdf',
            content: 'base64content',
            size: 1024,
            isValidPdf: true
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

      // Mock save failure
      const mockStrategy = {
        validateConfiguration: jest.fn(),
        save: jest.fn().mockRejectedValue(new Error('Storage failure'))
      };
      
      (AttachmentStorageFactory.createStrategy as jest.Mock).mockReturnValue(mockStrategy);

      // Act
      const result = await EmailProcessorService.processEmail(mimeContent);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      expect(result.error).toContain('Falha ao salvar attachment');
    });

    it('should skip non-PDF attachments from saving', async () => {
      // Arrange
      const mimeContent = 'From: test@example.com\r\nSubject: Test\r\n\r\nBody with text file';
      
      const mockEmail: Email = {
        headers: { from: 'test@example.com', to: 'dest@example.com', subject: 'Test' },
        body: 'Body',
        attachments: [
          {
            filename: 'document.txt',
            mimeType: 'text/plain',
            content: 'base64content',
            size: 512,
            isValidPdf: false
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
      expect(result.attachmentSaveResults).toBeDefined();
      expect(result.attachmentSaveResults).toHaveLength(0); // No PDFs to save
    });

    it('should skip invalid PDF attachments from saving', async () => {
      // Arrange
      const mimeContent = 'From: test@example.com\r\nSubject: Test\r\n\r\nBody with invalid PDF';
      
      const mockEmail: Email = {
        headers: { from: 'test@example.com', to: 'dest@example.com', subject: 'Test' },
        body: 'Body',
        attachments: [
          {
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

      // Mock PdfValidatorService to keep attachment as invalid
      const mockValidator = {
        validate: jest.fn((attachment) => {
          // Keep attachment as invalid for this test
          attachment.isValidPdf = false;
          if (attachment.validationDetails) {
            attachment.validationDetails.messages.push('Kept as invalid for test');
          }
        })
      };
      (PdfValidatorService as jest.Mock).mockImplementation(() => mockValidator);

      // Act
      const result = await EmailProcessorService.processEmail(mimeContent);

      // Assert
      expect(result.success).toBe(true);
      expect(result.attachmentSaveResults).toBeDefined();
      expect(result.attachmentSaveResults).toHaveLength(0); // No valid PDFs to save
    });
  });
});
