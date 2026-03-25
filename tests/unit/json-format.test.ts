/**
 * Testes unitários para validar output JSON formatado
 * 
 * Cenários de teste:
 * - JSON tem indentação de 2 espaços
 * - JSON sucesso tem estrutura esperada
 * - JSON erro tem estrutura esperada
 * - JSON é válido e parseável
 */

import { EmailHandler } from '../../app/src/handlers/EmailHandler';

describe('Output JSON Formatado', () => {
  const originalEnv = process.env;
  
  beforeEach(() => {
    // Setup env vars necessárias para validação de configuração
    process.env = { ...originalEnv };
    process.env.ATTACHMENT_SAVE_DIR = '/tmp/attachments';
  });
  
  afterAll(() => {
    process.env = originalEnv;
  });

  describe('Formatação JSON', () => {
    it('deve retornar JSON com indentação de 2 espaços', async () => {
      // Arrange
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
      // Arrange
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
      // Arrange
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
      // Arrange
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
      // Arrange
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
      // Arrange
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
      // Arrange
      const input = {};

      // Act
      const response = await EmailHandler.handle(input);

      // Assert
      expect(response.statusCode).toBe(400);
    });

    it('deve formatar JSON de erro com indentação correta', async () => {
      // Arrange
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

    it('deve retornar statusCode 400 para erros de processamento', async () => {
      // Arrange
      const input = {
        filePath: '/path/that/does/not/exist/file.mime'
      };

      // Act
      const response = await EmailHandler.handle(input);

      // Assert
      // EmailProcessorService captura FileNotFound e retorna resultado com success=false
      // que é tratado como erro de processamento (400), não exceção inesperada (500)
      expect(response.statusCode).toBe(400);
      
      const result = JSON.parse(response.body);
      expect(result.success).toBe(false);
      expect(result.error).toBeDefined();
    });
  });

  describe('Script invoke.js', () => {
    it('deve usar formatResult com 2 espaços de indentação', () => {
      // Este teste valida que o script usa a mesma formatação
      const fs = require('fs');
      const scriptPath = require('path').resolve(__dirname, '../../scripts/invoke.js');
      
      const scriptContent = fs.readFileSync(scriptPath, 'utf8');
      
      // Assert
      expect(scriptContent).toContain('JSON.stringify(result, null, 2)');
    });
  });

  describe('Casos de Borda', () => {
    it('deve formatar JSON mesmo com strings longas', async () => {
      // Arrange
      const longBody = 'A'.repeat(1000);
      const input = {
        mimeContent: `From: test@example.com\nTo: dest@example.com\nSubject: Test\n\n${longBody}`
      };

      // Act
      const response = await EmailHandler.handle(input);

      // Assert
      expect(() => JSON.parse(response.body)).not.toThrow();
      expect(response.body).toContain('\n  ');
    });

    it('deve formatar JSON com caracteres especiais', async () => {
      // Arrange
      const input = {
        mimeContent: 'From: "Test \\"User\\" <test@example.com>"\nTo: dest@example.com\nSubject: Test\n\nBody'
      };

      // Act
      const response = await EmailHandler.handle(input);

      // Assert
      expect(() => JSON.parse(response.body)).not.toThrow();
      
      const parsed = JSON.parse(response.body);
      expect(parsed.success).toBeDefined();
    });

    it('deve formatar JSON com quebras de linha no conteúdo', async () => {
      // Arrange
      const input = {
        mimeContent: 'From: test@example.com\nTo: dest@example.com\nSubject: Test\n\nLine 1\nLine 2\nLine 3'
      };

      // Act
      const response = await EmailHandler.handle(input);

      // Assert
      expect(() => JSON.parse(response.body)).not.toThrow();
      expect(response.body).toContain('\n  ');
    });
  });

  describe('Compatibilidade Lambda', () => {
    it('lambdaHandler deve retornar JSON formatado', async () => {
      // Arrange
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
