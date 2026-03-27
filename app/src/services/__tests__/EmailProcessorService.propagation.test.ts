import { EmailProcessorService } from '../EmailProcessorService';
import { EmailParserService } from '../EmailParserService';
import { PdfValidatorService } from '../PdfValidatorService';
import { StorageStrategySelector } from '../StorageStrategySelector';
import { AttachmentSavePipeline } from '../../pipelines/AttachmentSavePipeline';
import { Email } from '../../models/Email';
import { NotDownloadPathException } from '../../interfaces/IStorageStrategy';
import { IAttachmentStorageStrategy } from '../../interfaces/IAttachmentStorageStrategy';

// Mock dos serviços dependentes
jest.mock('../EmailParserService');
jest.mock('../PdfValidatorService');
jest.mock('../StorageStrategySelector');
jest.mock('../../pipelines/AttachmentSavePipeline');

describe('EmailProcessorService - Propagação de Exceções de Salvamento', () => {
  // Mock básico de email com PDF válido
  const mimeWithValidPdf = `Content-Type: multipart/mixed; boundary="boundary123"

--boundary123
Content-Type: text/plain

Teste de email com attachment PDF válido.

--boundary123
Content-Type: application/pdf; name="documento.pdf"
Content-Disposition: attachment; filename="documento.pdf"
Content-Transfer-Encoding: base64

JVBERi0xLjQKJcfsj6IKNSAwIG9iago8PC9MZW5ndGggNiAwIFI+PgpzdHJlYW0KDQogICAgICBD
b250ZcOqZG8gcGRmIHbDoWxpZG8gZGUgdGVzdGUNCmVuZHN0cmVhbQ0KZW5kb2JqCg0K

--boundary123--`;

  // Mock de email com PDF inválido
  const mimeWithInvalidPdf = `Content-Type: multipart/mixed; boundary="boundary456"

--boundary456
Content-Type: text/plain

Email com attachment inválido.

--boundary456
Content-Type: application/pdf; name="invalido.pdf"
Content-Disposition: attachment; filename="invalido.pdf"
Content-Transfer-Encoding: base64

Tm90IGEgcmVhbCBQREYgZmlsZQ==

--boundary456--`;

  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup default mocks
    (StorageStrategySelector.validateStorageConfiguration as jest.Mock).mockImplementation(() => {
      // Default: successful validation
    });
  });

  describe('Propagação de Exceções na Pipeline Completa', () => {
    it('deve propagar exceção de falha de salvamento e interromper pipeline', async () => {
      // Arrange: Mock strategy que falha
      const mockFailingStrategy: IAttachmentStorageStrategy = {
        validateConfiguration: jest.fn().mockReturnValue(true),
        save: jest.fn().mockRejectedValue(new Error('Falha ao salvar attachment por permission denied'))
      };

      (StorageStrategySelector.createStrategy as jest.Mock).mockReturnValue(mockFailingStrategy);
      
      // Mock AttachmentSavePipeline que falha
      const mockSavePipeline = {
        save: jest.fn().mockResolvedValue({
          success: false,
          filename: 'documento.pdf',
          savedPath: '',
          error: 'Falha ao salvar attachment por permission denied'
        })
      };
      
      (AttachmentSavePipeline as jest.Mock).mockImplementation(() => mockSavePipeline);

      // Mock email válido com PDF
      const mockEmail: Email = {
        headers: { from: 'test@example.com', to: '', subject: 'Test' },
        body: 'Body',
        attachments: [
          {
            filename: 'documento.pdf',
            mimeType: 'application/pdf',
            content: 'JVBERi0xLjQ=',
            size: 1000,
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
          size: 1000,
          attachmentCount: 1,
          pdfCount: 1,
          processedAt: new Date(),
          processingTimeMs: 50
        }
      };

      (EmailParserService.parseWithValidation as jest.Mock).mockReturnValue(mockEmail);
      
      const mockValidator = {
        validate: jest.fn((attachment) => {
          attachment.isValidPdf = true;
        })
      };
      
      (PdfValidatorService as jest.Mock).mockImplementation(() => mockValidator);

      // Act: Processa email
      const result = await EmailProcessorService.processEmail(mimeWithValidPdf);

      // Assert: Deve retornar sucesso, mas com falha no salvamento
      expect(result.success).toBe(true);
      expect(result.attachmentSaveResult?.success).toBe(false);
      expect(result.attachmentSaveResult?.error).toContain('permission denied');
    });

    it('deve propagar exceção quando storage strategy não está configurada', async () => {
      // Arrange: Mock que falha na validação
      (StorageStrategySelector.validateStorageConfiguration as jest.Mock).mockImplementation(() => {
        throw new NotDownloadPathException('Configuração de storage ausente');
      });

      // Act: Processa email
      const result = await EmailProcessorService.processEmail(mimeWithValidPdf);

      // Assert: Deve propagar exceção envolvida
      expect(result.success).toBe(false);
      expect(result.error).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      expect(result.error).toContain('Configuração de storage ausente');
    });

    it('deve propagar exceção de parsing e interromper antes do salvamento', async () => {
      // Arrange: Mock que falha no parsing
      (EmailParserService.parseWithValidation as jest.Mock).mockImplementation(() => {
        throw new Error('Falha na análise do email MIME');
      });

      // Act: Processa email
      const result = await EmailProcessorService.processEmail(mimeWithInvalidPdf);

      // Assert: Deve propagar exceção de parsing
      expect(result.success).toBe(false);
      expect(result.error).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      expect(result.error).toContain('Falha na análise do email MIME');
    });

    it('deve propagar exceção de validação PDF e interromper pipeline', async () => {
      // Arrange: Mock email válido com PDF inválido
      const mockEmail: Email = {
        headers: { from: 'test@example.com', to: '', subject: 'Test' },
        body: 'Body',
        attachments: [
          {
            filename: 'invalido.pdf',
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
          size: 1000,
          attachmentCount: 1,
          pdfCount: 0,
          processedAt: new Date(),
          processingTimeMs: 50
        }
      };

      (EmailParserService.parseWithValidation as jest.Mock).mockReturnValue(mockEmail);
      
      // Mock validator que marca como inválido
      const mockValidator = {
        validate: jest.fn((attachment) => {
          attachment.isValidPdf = false;
        })
      };
      
      (PdfValidatorService as jest.Mock).mockImplementation(() => mockValidator);

      // Act: Processa email
      const result = await EmailProcessorService.processEmail(mimeWithInvalidPdf);

      // Assert: Deve interromper por PDF inválido
      expect(result.success).toBe(false);
      expect(result.error).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      expect(result.error).toContain('PDF inválido');
      expect(result.error).toContain('invalido.pdf');
    });

    it('deve propagar exceção interna de validação com envolvimento XPTO', async () => {
      // Arrange: Mock email válido
      const mockEmail: Email = {
        headers: { from: 'test@example.com', to: '', subject: 'Test' },
        body: 'Body',
        attachments: [
          {
            filename: 'documento.pdf',
            mimeType: 'application/pdf',
            content: 'JVBERi0xLjQ=',
            size: 1000,
            isValidPdf: false
          }
        ],
        metadata: {
          size: 1000,
          attachmentCount: 1,
          pdfCount: 0,
          processedAt: new Date(),
          processingTimeMs: 50
        }
      };

      (EmailParserService.parseWithValidation as jest.Mock).mockReturnValue(mockEmail);
      
      // Mock validator que lança exceção interna
      const mockValidator = {
        validate: jest.fn(() => {
          throw new Error('Internal validation error');
        })
      };
      
      (PdfValidatorService as jest.Mock).mockImplementation(() => mockValidator);

      // Act: Processa email
      const result = await EmailProcessorService.processEmail(mimeWithValidPdf);

      // Assert: Deve propagar exceção interna envolvida
      expect(result.success).toBe(false);
      expect(result.error).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      expect(result.error).toContain('Internal validation error');
    });

    it('deve propagar exceção de criação de strategy e interromper antes do parse', async () => {
      // Arrange: Reset mocks e reconfigure
      jest.clearAllMocks();
      
      // Mock que falha na criação de strategy
      (StorageStrategySelector.validateStorageConfiguration as jest.Mock).mockImplementation(() => {
        // Validação passa - não faz nada
      });
      
      (StorageStrategySelector.createStrategy as jest.Mock).mockImplementation(() => {
        throw new Error('Failed to create storage strategy');
      });

      // Mock de email válido para chegar até a criação da strategy
      const mockEmail: Email = {
        headers: { from: 'test@example.com', to: '', subject: 'Test' },
        body: 'Body',
        attachments: [
          {
            filename: 'documento.pdf',
            mimeType: 'application/pdf',
            content: 'JVBERi0xLjQ=',
            size: 1000,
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
          size: 1000,
          attachmentCount: 1,
          pdfCount: 1,
          processedAt: new Date(),
          processingTimeMs: 50
        }
      };
      
      (EmailParserService.parseWithValidation as jest.Mock).mockReturnValue(mockEmail);
      
      // Mock do validator para não interferir
      const mockValidator = {
        validate: jest.fn((attachment) => {
          attachment.isValidPdf = true;
        })
      };
      
      (PdfValidatorService as jest.Mock).mockImplementation(() => mockValidator);

      // Act: Processa email
      const result = await EmailProcessorService.processEmail(mimeWithValidPdf);

      // Assert: Deve propagar exceção de strategy
      expect(result.success).toBe(false);
      expect(result.error).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      expect(result.error).toContain('Failed to create storage strategy');
    });

    it('deve garantir que exceções são SEMPRE envolvidas com XPTO', async () => {
      // Arrange: Mock que falha sem XPTO na mensagem
      (EmailParserService.parseWithValidation as jest.Mock).mockImplementation(() => {
        throw new Error('Simple error message without XPTO');
      });

      // Act: Processa email
      const result = await EmailProcessorService.processEmail(mimeWithValidPdf);

      // Assert: Deve sempre envolver com XPTO
      expect(result.success).toBe(false);
      expect(result.error).toBe('Erro XPTO ocorrido, DEVEMOS lidar com exceção: Simple error message without XPTO');
      expect(result.error).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
    });

    it('deve preservar mensagem XPTO se já presente', async () => {
      // Arrange: Mock que falha COM XPTO na mensagem
      (EmailParserService.parseWithValidation as jest.Mock).mockImplementation(() => {
        throw new Error('Erro XPTO ocorrido, DEVEMOS lidar com exceção: Original error');
      });

      // Act: Processa email
      const result = await EmailProcessorService.processEmail(mimeWithValidPdf);

      // Assert: Deve preservar mensagem original XPTO
      expect(result.success).toBe(false);
      expect(result.error).toBe('Erro XPTO ocorrido, DEVEMOS lidar com exceção: Original error');
    });
  });
});