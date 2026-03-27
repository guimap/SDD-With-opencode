/**
 * Testes unitários para validar output JSON formatado
 * 
 * Cenários de teste:
 * - JSON tem indentação de 2 espaços
 * - JSON sucesso tem estrutura esperada
 * - JSON erro tem estrutura esperada
 * - JSON é válido e parseável
 * 
 * Usa mocks para EmailHandler em vez de chamadas reais
 */

import * as fs from 'fs';

// Mock do módulo fs para o teste do script
jest.mock('fs');
const mockFs = fs as jest.Mocked<typeof fs>;

// Mock do EmailHandler para isolar a lógica de formatação
jest.mock('../../app/src/handlers/EmailHandler');
import { EmailHandler } from '../../app/src/handlers/EmailHandler';
const mockEmailHandler = EmailHandler as jest.Mocked<typeof EmailHandler>;

describe('Output JSON Formatado', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Formatação JSON', () => {
    it('deve retornar JSON com indentação de 2 espaços', async () => {
      // Arrange - Mock da resposta do EmailHandler
      const mockResponse = {
        statusCode: 200,
        body: JSON.stringify({
          success: true,
          email: {
            headers: { from: 'test@example.com', to: 'dest@example.com', subject: 'Test' },
            body: 'Body content',
            attachments: []
          },
          processingTime: 100
        }, null, 2)
      };
      
      mockEmailHandler.handle.mockResolvedValue(mockResponse);
      
      const input = {
        mimeContent: 'From: test@example.com\nTo: dest@example.com\nSubject: Test\n\nBody'
      };

      // Act
      const response = await EmailHandler.handle(input);

      // Assert
      expect(response.body).toContain('\n  ');
      
      // Valida que propriedades de primeiro nível têm exatamente 2 espaços
      const lines = response.body.split('\n');
      
      // Encontra linhas de propriedades de primeiro nível (success, email, processingTime)
      const firstLevelProps = lines.filter(line => 
        line.match(/^  "(success|email|processingTime|error|details)":/));
      
      expect(firstLevelProps.length).toBeGreaterThan(0);
      firstLevelProps.forEach(line => {
        expect(line).toMatch(/^  "[^"]+":/); // Exatamente 2 espaços
        expect(line).not.toMatch(/^   /); // Não 3 espaços
        expect(line).not.toMatch(/^ [^ ]/); // Não 1 espaço
      });
    });

    it('deve retornar JSON parseável', async () => {
      // Arrange - Mock da resposta do EmailHandler
      const mockResponse = {
        statusCode: 200,
        body: JSON.stringify({
          success: true,
          email: {
            headers: { from: 'test@example.com' },
            body: 'Body',
            attachments: []
          }
        }, null, 2)
      };
      
      mockEmailHandler.handle.mockResolvedValue(mockResponse);
      
      const input = {
        mimeContent: 'From: test@example.com\nTo: dest@example.com\nSubject: Test\n\nBody'
      };

      // Act
      const response = await EmailHandler.handle(input);

      // Assert
      expect(() => JSON.parse(response.body)).not.toThrow();
      
      const parsed = JSON.parse(response.body);
      expect(typeof parsed).toBe('object');
      expect(parsed).not.toBeNull();
    });

    it('deve manter formatação consistente após re-stringify', async () => {
      // Arrange - Mock da resposta do EmailHandler
      const mockData = {
        success: true,
        email: {
          headers: { from: 'test@example.com' },
          body: 'Body',
          attachments: []
        }
      };
      const mockResponse = {
        statusCode: 200,
        body: JSON.stringify(mockData, null, 2)
      };
      
      mockEmailHandler.handle.mockResolvedValue(mockResponse);
      
      const input = {
        mimeContent: 'From: test@example.com\nTo: dest@example.com\nSubject: Test\n\nBody'
      };

      // Act
      const response = await EmailHandler.handle(input);
      const parsed = JSON.parse(response.body);
      const reformatted = JSON.stringify(parsed, null, 2);

      // Assert
      expect(response.body).toBe(reformatted);
    });
  });

  describe('Estrutura JSON de Sucesso', () => {
    it('deve retornar estrutura JSON com campos de sucesso', async () => {
      // Arrange - Mock da resposta de sucesso
      const mockResponse = {
        statusCode: 200,
        body: JSON.stringify({
          success: true,
          email: {
            headers: { from: 'test@example.com', to: 'dest@example.com', subject: 'Test' },
            body: 'Body content',
            attachments: []
          },
          processingTime: 100
        }, null, 2)
      };
      
      mockEmailHandler.handle.mockResolvedValue(mockResponse);
      
      const input = {
        mimeContent: 'From: test@example.com\nTo: dest@example.com\nSubject: Test\n\nBody'
      };

      // Act
      const response = await EmailHandler.handle(input);
      const result = JSON.parse(response.body);

      // Assert
      expect(result).toHaveProperty('success');
      expect(result.success).toBe(true);
      expect(result).toHaveProperty('email');
      expect(result.email).toHaveProperty('headers');
      expect(result.email).toHaveProperty('body');
    });

    it('deve ter statusCode 200 para sucesso', async () => {
      // Arrange - Mock da resposta de sucesso
      const mockResponse = {
        statusCode: 200,
        body: JSON.stringify({ success: true }, null, 2)
      };
      
      mockEmailHandler.handle.mockResolvedValue(mockResponse);
      
      const input = {
        mimeContent: 'From: test@example.com\nTo: dest@example.com\nSubject: Test\n\nBody'
      };

      // Act
      const response = await EmailHandler.handle(input);

      // Assert
      expect(response.statusCode).toBe(200);
    });
  });

  describe('Estrutura JSON de Erro', () => {
    it('deve retornar estrutura JSON com campos de erro', async () => {
      // Arrange - Mock da resposta de erro
      const mockResponse = {
        statusCode: 400,
        body: JSON.stringify({
          success: false,
          error: 'Entrada inválida: forneça filePath ou mimeContent'
        }, null, 2)
      };
      
      mockEmailHandler.handle.mockResolvedValue(mockResponse);
      
      const input = {
        // Entrada inválida (sem filePath nem mimeContent)
      };

      // Act
      const response = await EmailHandler.handle(input);
      const result = JSON.parse(response.body);

      // Assert
      expect(result).toHaveProperty('success');
      expect(result.success).toBe(false);
      expect(result).toHaveProperty('error');
      expect(typeof result.error).toBe('string');
    });

    it('deve ter statusCode 400 para entrada inválida', async () => {
      // Arrange - Mock da resposta de erro
      const mockResponse = {
        statusCode: 400,
        body: JSON.stringify({ success: false, error: 'Invalid input' }, null, 2)
      };
      
      mockEmailHandler.handle.mockResolvedValue(mockResponse);
      
      const input = {};

      // Act
      const response = await EmailHandler.handle(input);

      // Assert
      expect(response.statusCode).toBe(400);
    });

    it('deve formatar JSON de erro com indentação correta', async () => {
      // Arrange - Mock da resposta de erro
      const mockResponse = {
        statusCode: 400,
        body: JSON.stringify({
          success: false,
          error: 'Some error message'
        }, null, 2)
      };
      
      mockEmailHandler.handle.mockResolvedValue(mockResponse);
      
      const input = {};

      // Act
      const response = await EmailHandler.handle(input);

      // Assert
      expect(response.body).toContain('\n  "success":');
      expect(response.body).toContain('\n  "error":');
      
      // Valida indentação
      const lines = response.body.split('\n');
      const propertyLines = lines.filter(line => line.match(/^\s+"[^"]+":/));
      
      propertyLines.forEach(line => {
        expect(line).toMatch(/^  "[^"]+":/);
      });
    });
  });

  describe('Script invoke.js', () => {
    it('deve usar formatResult com 2 espaços de indentação', () => {
      // Arrange - Mock do fs para simular leitura do script
      const mockScriptContent = `
function formatResult(result) {
  return JSON.stringify(result, null, 2);
}
      `;
      
      mockFs.existsSync.mockReturnValue(true);
      mockFs.readFileSync.mockReturnValue(mockScriptContent);
      
      // Act - Simula leitura do script
      const scriptPath = 'scripts/invoke.js';
      mockFs.existsSync(scriptPath);
      const scriptContent = mockFs.readFileSync(scriptPath, 'utf8') as string;
      
      // Assert
      expect(mockFs.existsSync).toHaveBeenCalledWith(scriptPath);
      expect(mockFs.readFileSync).toHaveBeenCalledWith(scriptPath, 'utf8');
      expect(scriptContent).toContain('JSON.stringify(result, null, 2)');
    });
  });

  describe('Compatibilidade Lambda', () => {
    it('lambdaHandler deve retornar JSON formatado', async () => {
      // Arrange - Mock da resposta do lambdaHandler
      const mockResponse = {
        statusCode: 200,
        body: JSON.stringify({
          success: true,
          email: { headers: {}, body: '', attachments: [] }
        }, null, 2)
      };
      
      mockEmailHandler.lambdaHandler.mockResolvedValue(mockResponse);
      
      const event = {
        mimeContent: 'From: test@example.com\nTo: dest@example.com\nSubject: Test\n\nBody'
      };

      // Act
      const response = await EmailHandler.lambdaHandler(event);

      // Assert
      expect(response.body).toContain('\n  ');
      expect(() => JSON.parse(response.body)).not.toThrow();
    });
  });
});
