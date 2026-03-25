import * as fs from 'fs';
import { CliHandler } from '../../app/src/handlers/cli';
import { EmailParserService } from '../../app/src/services/EmailParserService';

// Mock do fs para testes
jest.mock('fs');

describe('CliHandler - Tratamento de Erros', () => {
  const originalEnv = process.env;
  
  beforeEach(() => {
    jest.clearAllMocks();
    
    // Setup env vars necessárias para validação de configuração
    process.env = { ...originalEnv };
    process.env.ATTACHMENT_SAVE_DIR = '/tmp/attachments';
  });
  
  afterAll(() => {
    process.env = originalEnv;
  });

  describe('processFile', () => {
    it('deve retornar erro com mensagem padrão quando arquivo não existe', async () => {
      // Arrange
      const filePath = '/path/to/nonexistent.mime';
      (fs.existsSync as jest.Mock).mockReturnValue(false);

      // Act
      const result = await CliHandler.processFile(filePath);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error?.message).toBe('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      expect(result.error?.details).toContain('Arquivo não encontrado');
      expect(result.error?.details).toContain(filePath);
    });

    it('deve retornar erro com mensagem padrão quando arquivo MIME é malformado', async () => {
      // Arrange
      const filePath = '/path/to/malformed.mime';
      const malformedContent = 'Este não é um email MIME válido!';
      (fs.existsSync as jest.Mock).mockReturnValue(true);
      (fs.readFileSync as jest.Mock).mockReturnValue(malformedContent);

      // Mock do serviço para lançar exceção
      jest.spyOn(EmailParserService, 'parseWithValidation').mockImplementation(() => {
        throw new Error('Headers não encontrados no conteúdo MIME');
      });

      // Act
      const result = await CliHandler.processFile(filePath);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error?.message).toBe('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      expect(result.error?.details).toContain('Headers não encontrados');
    });

    it('deve retornar erro com mensagem padrão quando arquivo excede limite de tamanho', async () => {
      // Arrange
      const filePath = '/path/to/large.mime';
      const largeContent = 'A'.repeat(11 * 1024 * 1024); // 11MB
      (fs.existsSync as jest.Mock).mockReturnValue(true);
      (fs.readFileSync as jest.Mock).mockReturnValue(largeContent);

      // Mock do serviço para lançar exceção de tamanho
      jest.spyOn(EmailParserService, 'parseWithValidation').mockImplementation(() => {
        throw new Error('Arquivo MIME excede limite de 10MB. Tamanho: 11.00MB');
      });

      // Act
      const result = await CliHandler.processFile(filePath);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error?.message).toBe('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      expect(result.error?.details).toContain('excede limite de 10MB');
    });

    it('deve retornar erro com mensagem padrão quando encoding é inválido', async () => {
      // Arrange
      const filePath = '/path/to/invalid-encoding.mime';
      const invalidEncodingContent = 'Invalid UTF-8 content';
      (fs.existsSync as jest.Mock).mockReturnValue(true);
      (fs.readFileSync as jest.Mock).mockReturnValue(invalidEncodingContent);

      // Mock do serviço para lançar exceção de encoding
      jest.spyOn(EmailParserService, 'parseWithValidation').mockImplementation(() => {
        throw new Error('Erro de encoding: arquivo não pode ser lido como UTF-8');
      });

      // Act
      const result = await CliHandler.processFile(filePath);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error?.message).toBe('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      expect(result.error?.details).toContain('Erro de encoding');
    });

    it('deve processar arquivo válido com sucesso', async () => {
      // Arrange
      const filePath = '/path/to/valid.mime';
      const validContent = `From: sender@example.com
To: receiver@example.com
Subject: Test Email
Content-Type: text/plain

This is a test email body.`;

      (fs.existsSync as jest.Mock).mockReturnValue(true);
      (fs.readFileSync as jest.Mock).mockReturnValue(validContent);

      const mockEmail = {
        headers: {
          from: 'sender@example.com',
          to: 'receiver@example.com',
          subject: 'Test Email'
        },
        body: 'This is a test email body.',
        attachments: [],
        metadata: {
          size: validContent.length,
          attachmentCount: 0,
          pdfCount: 0,
          processedAt: new Date(),
          processingTimeMs: 10
        }
      };

      jest.spyOn(EmailParserService, 'parseWithValidation').mockReturnValue(mockEmail);

      // Act
      const result = await CliHandler.processFile(filePath);

      // Assert
      expect(result.success).toBe(true);
      expect(result.email).toBeDefined();
      expect(result.email?.headers.from).toBe('sender@example.com');
      expect(result.error).toBeUndefined();
    });

    it('deve capturar erros não esperados e retornar mensagem padrão', async () => {
      // Arrange
      const filePath = '/path/to/file.mime';
      (fs.existsSync as jest.Mock).mockReturnValue(true);
      (fs.readFileSync as jest.Mock).mockImplementation(() => {
        throw new Error('Unexpected file system error');
      });

      // Act
      const result = await CliHandler.processFile(filePath);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
      expect(result.error?.message).toBe('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      expect(result.error?.details).toContain('Unexpected file system error');
    });
  });

  describe('formatOutput', () => {
    it('deve formatar resultado de sucesso corretamente', () => {
      // Arrange
      const result = {
        success: true,
        email: {
          headers: {
            from: 'sender@example.com',
            to: 'receiver@example.com',
            subject: 'Test'
          },
          body: 'Test body content',
          attachments: [],
          metadata: {
            size: 100,
            attachmentCount: 0,
            pdfCount: 0,
            processedAt: new Date('2026-03-25T10:00:00Z'),
            processingTimeMs: 10
          }
        }
      };

      // Act
      const output = CliHandler.formatOutput(result);
      const parsed = JSON.parse(output);

      // Assert
      expect(parsed.success).toBe(true);
      expect(parsed.email).toBeDefined();
      expect(parsed.email.headers.from).toBe('sender@example.com');
    });

    it('deve formatar resultado de erro corretamente', () => {
      // Arrange
      const result = {
        success: false,
        error: {
          message: 'Erro XPTO ocorrido, DEVEMOS lidar com exceção',
          details: 'Arquivo não encontrado: /path/to/file.mime'
        }
      };

      // Act
      const output = CliHandler.formatOutput(result);
      const parsed = JSON.parse(output);

      // Assert
      expect(parsed.success).toBe(false);
      expect(parsed.error).toBeDefined();
      expect(parsed.error.message).toBe('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      expect(parsed.error.details).toContain('Arquivo não encontrado');
    });

    it('deve truncar body muito longo no output', () => {
      // Arrange
      const longBody = 'A'.repeat(300);
      const result = {
        success: true,
        email: {
          headers: {
            from: 'sender@example.com',
            to: 'receiver@example.com',
            subject: 'Test'
          },
          body: longBody,
          attachments: [],
          metadata: {
            size: 100,
            attachmentCount: 0,
            pdfCount: 0,
            processedAt: new Date(),
            processingTimeMs: 10
          }
        }
      };

      // Act
      const output = CliHandler.formatOutput(result);
      const parsed = JSON.parse(output);

      // Assert
      expect(parsed.email.body.length).toBeLessThan(longBody.length);
      expect(parsed.email.body).toContain('...');
    });
  });

  describe('main', () => {
    it('deve retornar erro quando argumentos estão ausentes', async () => {
      // Arrange
      const consoleErrorSpy = jest.spyOn(console, 'error').mockImplementation();
      const processExitSpy = jest.spyOn(process, 'exit').mockImplementation(() => {
        throw new Error('process.exit called');
      });

      // Act & Assert
      await expect(CliHandler.main([])).rejects.toThrow('process.exit called');
      expect(consoleErrorSpy).toHaveBeenCalledWith('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      expect(processExitSpy).toHaveBeenCalledWith(1);

      // Cleanup
      consoleErrorSpy.mockRestore();
      processExitSpy.mockRestore();
    });
  });
});
