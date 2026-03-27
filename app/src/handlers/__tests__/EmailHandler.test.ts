import { EmailHandler, processEmailFile, processEmailContent } from '../EmailHandler';
import { EmailProcessorService } from '../../services/EmailProcessorService';
import * as EnvConfig from '../../config/EnvConfig';

// Mock do EmailProcessorService
jest.mock('../../services/EmailProcessorService');
jest.mock('../../config/EnvConfig');

const mockedEnvConfig = EnvConfig as jest.Mocked<typeof EnvConfig>;

describe('EmailHandler', () => {
  
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup env config defaults (local storage configured)
    mockedEnvConfig.getAttachmentSaveDir.mockReturnValue('/tmp/attachments');
    mockedEnvConfig.getAttachmentBucket.mockReturnValue('');
    mockedEnvConfig.getAttachmentPrefix.mockReturnValue('');
    mockedEnvConfig.getMaxSizeMB.mockReturnValue(10);
    mockedEnvConfig.isLocal.mockReturnValue(false);
    mockedEnvConfig.isS3.mockReturnValue(false);
  });

  describe('handle()', () => {
    it('deve processar arquivo quando recebe filePath', async () => {
      // Arrange
      const mockResult = {
        success: true,
        email: {
          headers: { from: 'test@example.com', to: 'dest@example.com', subject: 'Test' },
          body: 'Test body',
          attachments: [],
          metadata: {
            size: 1000,
            attachmentCount: 0,
            pdfCount: 0,
            processedAt: new Date(),
            processingTimeMs: 50
          }
        },
        processingTime: 50
      };

      (EmailProcessorService.processEmailFromFile as jest.Mock).mockResolvedValue(mockResult);

      // Act
      const response = await EmailHandler.handle({ filePath: '/path/to/email.mime' });

      // Assert
      expect(response.statusCode).toBe(200);
      expect(EmailProcessorService.processEmailFromFile).toHaveBeenCalledWith('/path/to/email.mime');
      
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.email).toBeDefined();
    });

    it('deve processar conteúdo quando recebe mimeContent', async () => {
      // Arrange
      const mimeContent = 'From: test@example.com\r\nTo: dest@example.com\r\nSubject: Test\r\n\r\nBody';
      const mockResult = {
        success: true,
        email: {
          headers: { from: 'test@example.com', to: 'dest@example.com', subject: 'Test' },
          body: 'Body',
          attachments: [],
          metadata: {
            size: mimeContent.length,
            attachmentCount: 0,
            pdfCount: 0,
            processedAt: new Date(),
            processingTimeMs: 30
          }
        },
        processingTime: 30
      };

      (EmailProcessorService.processEmail as jest.Mock).mockResolvedValue(mockResult);

      // Act
      const response = await EmailHandler.handle({ mimeContent });

      // Assert
      expect(response.statusCode).toBe(200);
      expect(EmailProcessorService.processEmail).toHaveBeenCalledWith(mimeContent);
      
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
      expect(body.email).toBeDefined();
    });

    it('deve retornar erro 400 quando entrada é inválida', async () => {
      // Arrange - no storage configured
      mockedEnvConfig.getAttachmentSaveDir.mockReturnValue('');
      mockedEnvConfig.getAttachmentBucket.mockReturnValue('');
      
      // Act
      const response = await EmailHandler.handle({});

      // Assert
      expect(response.statusCode).toBe(400);
      
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error).toContain('Configuração de storage não definida');
    });

    it('deve retornar erro 400 quando processamento falha', async () => {
      // Arrange
      const mockResult = {
        success: false,
        error: 'Erro XPTO ocorrido, DEVEMOS lidar com exceção: Arquivo malformado',
        details: 'Detalhes do erro'
      };

      (EmailProcessorService.processEmailFromFile as jest.Mock).mockResolvedValue(mockResult);

      // Act
      const response = await EmailHandler.handle({ filePath: '/path/to/bad-email.mime' });

      // Assert
      expect(response.statusCode).toBe(400);
      
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error).toContain('Erro XPTO ocorrido');
    });

    it('deve retornar erro 500 quando exceção inesperada ocorre', async () => {
      // Arrange
      (EmailProcessorService.processEmailFromFile as jest.Mock).mockRejectedValue(
        new Error('Erro inesperado')
      );

      // Act
      const response = await EmailHandler.handle({ filePath: '/path/to/email.mime' });

      // Assert
      expect(response.statusCode).toBe(500);
      
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      expect(body.error).toContain('Erro inesperado');
    });
  });

  describe('process()', () => {
    it('deve processar arquivo e retornar resultado direto', async () => {
      // Arrange
      const mockResult = {
        success: true,
        email: {
          headers: { from: 'test@example.com', to: 'dest@example.com', subject: 'Test' },
          body: 'Test body',
          attachments: [],
          metadata: {
            size: 1000,
            attachmentCount: 0,
            pdfCount: 0,
            processedAt: new Date(),
            processingTimeMs: 50
          }
        },
        processingTime: 50
      };

      (EmailProcessorService.processEmailFromFile as jest.Mock).mockResolvedValue(mockResult);

      // Act
      const result = await EmailHandler.process({ filePath: '/path/to/email.mime' });

      // Assert
      expect(result.success).toBe(true);
      expect(result.email).toBeDefined();
      expect(EmailProcessorService.processEmailFromFile).toHaveBeenCalledWith('/path/to/email.mime');
    });

    it('deve processar conteúdo e retornar resultado direto', async () => {
      // Arrange
      const mimeContent = 'From: test@example.com\r\nSubject: Test\r\n\r\nBody';
      const mockResult = {
        success: true,
        email: {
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
        },
        processingTime: 30
      };

      (EmailProcessorService.processEmail as jest.Mock).mockResolvedValue(mockResult);

      // Act
      const result = await EmailHandler.process({ mimeContent });

      // Assert
      expect(result.success).toBe(true);
      expect(result.email).toBeDefined();
      expect(EmailProcessorService.processEmail).toHaveBeenCalledWith(mimeContent);
    });

    it('deve retornar erro quando entrada é inválida', async () => {
      // Arrange - no storage configured
      mockedEnvConfig.getAttachmentSaveDir.mockReturnValue('');
      mockedEnvConfig.getAttachmentBucket.mockReturnValue('');
      
      // Act
      const result = await EmailHandler.process({});

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('Configuração de storage não definida');
    });
  });

  describe('lambdaHandler()', () => {
    it('deve funcionar como alias para handle()', async () => {
      // Arrange
      const mimeContent = 'From: test@example.com\r\nSubject: Test\r\n\r\nBody';
      const mockResult = {
        success: true,
        email: {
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
        },
        processingTime: 30
      };

      (EmailProcessorService.processEmail as jest.Mock).mockResolvedValue(mockResult);

      // Act
      const response = await EmailHandler.lambdaHandler({ mimeContent });

      // Assert
      expect(response.statusCode).toBe(200);
      expect(EmailProcessorService.processEmail).toHaveBeenCalledWith(mimeContent);
      
      const body = JSON.parse(response.body);
      expect(body.success).toBe(true);
    });

    it('deve ignorar context quando fornecido', async () => {
      // Arrange
      const mockResult = {
        success: true,
        email: {
          headers: { from: 'test@example.com', to: '', subject: 'Test' },
          body: 'Body',
          attachments: [],
          metadata: {
            size: 100,
            attachmentCount: 0,
            pdfCount: 0,
            processedAt: new Date(),
            processingTimeMs: 30
          }
        },
        processingTime: 30
      };

      (EmailProcessorService.processEmail as jest.Mock).mockResolvedValue(mockResult);

      // Act
      const response = await EmailHandler.lambdaHandler(
        { mimeContent: 'test' },
        { requestId: '123', functionName: 'test-function' }
      );

      // Assert
      expect(response.statusCode).toBe(200);
    });
  });

  describe('processEmailFile()', () => {
    it('deve ser função de conveniência para processar arquivo', async () => {
      // Arrange
      const mockResult = {
        success: true,
        email: {
          headers: { from: 'test@example.com', to: 'dest@example.com', subject: 'Test' },
          body: 'Test body',
          attachments: [],
          metadata: {
            size: 1000,
            attachmentCount: 0,
            pdfCount: 0,
            processedAt: new Date(),
            processingTimeMs: 50
          }
        },
        processingTime: 50
      };

      (EmailProcessorService.processEmailFromFile as jest.Mock).mockResolvedValue(mockResult);

      // Act
      const result = await processEmailFile('/path/to/email.mime');

      // Assert
      expect(result.success).toBe(true);
      expect(EmailProcessorService.processEmailFromFile).toHaveBeenCalledWith('/path/to/email.mime');
    });
  });

  describe('processEmailContent()', () => {
    it('deve ser função de conveniência para processar conteúdo', async () => {
      // Arrange
      const mimeContent = 'From: test@example.com\r\nSubject: Test\r\n\r\nBody';
      const mockResult = {
        success: true,
        email: {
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
        },
        processingTime: 30
      };

      (EmailProcessorService.processEmail as jest.Mock).mockResolvedValue(mockResult);

      // Act
      const result = await processEmailContent(mimeContent);

      // Assert
      expect(result.success).toBe(true);
      expect(EmailProcessorService.processEmail).toHaveBeenCalledWith(mimeContent);
    });
  });

  describe('Cenário: arquivo não encontrado', () => {
    it('deve retornar erro específico quando arquivo não existe', async () => {
      // Arrange
      const mockResult = {
        success: false,
        error: 'Arquivo não encontrado',
        details: 'O arquivo "/path/inexistente.mime" não existe ou não pode ser acessado.'
      };

      (EmailProcessorService.processEmailFromFile as jest.Mock).mockResolvedValue(mockResult);

      // Act - mantém configuração válida para que chegue na verificação do arquivo
      const response = await EmailHandler.handle({ filePath: '/path/inexistente.mime' });

      // Assert
      expect(response.statusCode).toBe(400);
      
      const body = JSON.parse(response.body);
      expect(body.success).toBe(false);
      expect(body.error).toBe('Arquivo não encontrado');
    });
  });

  describe('Cenário: output JSON formatado', () => {
    it('deve retornar JSON com indentação de 2 espaços', async () => {
      // Arrange
      const mockResult = {
        success: true,
        email: {
          headers: { from: 'test@example.com', to: 'dest@example.com', subject: 'Test' },
          body: 'Test body',
          attachments: [],
          metadata: {
            size: 1000,
            attachmentCount: 0,
            pdfCount: 0,
            processedAt: new Date(),
            processingTimeMs: 50
          }
        },
        processingTime: 50
      };

      (EmailProcessorService.processEmailFromFile as jest.Mock).mockResolvedValue(mockResult);

      // Act
      const response = await EmailHandler.handle({ filePath: '/path/to/email.mime' });

      // Assert
      // Verifica que o JSON tem indentação (contém newlines e espaços)
      expect(response.body).toContain('\n');
      expect(response.body).toContain('  '); // 2 espaços de indentação
      
      // Valida que é JSON válido
      const parsed = JSON.parse(response.body);
      expect(parsed.success).toBe(true);
    });
  });

  describe('Cenário: output de erro estruturado', () => {
    it('deve incluir campos success, error, details quando falha', async () => {
      // Arrange
      const mockResult = {
        success: false,
        error: 'Erro XPTO ocorrido, DEVEMOS lidar com exceção: Email malformado',
        details: 'Stack trace aqui'
      };

      (EmailProcessorService.processEmailFromFile as jest.Mock).mockResolvedValue(mockResult);

      // Act
      const response = await EmailHandler.handle({ filePath: '/path/to/bad-email.mime' });

      // Assert
      const body = JSON.parse(response.body);
      expect(body).toHaveProperty('success', false);
      expect(body).toHaveProperty('error');
      expect(body).toHaveProperty('details');
      expect(body.error).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
    });
  });
});
