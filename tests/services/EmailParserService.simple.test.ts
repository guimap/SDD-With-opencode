/**
 * Testes unitários para EmailParserService
 * Usa dados simulados em vez de leitura real de arquivos
 */

import { EmailParserService } from '../../app/src/services/EmailParserService';
import { Email } from '../../app/src/models/Email';

describe('EmailParserService - Simple Email (Task 10.1)', () => {
  // Dados de teste inline em vez de leitura de arquivo
  const simpleEmailContent = `From: sender@example.com
To: receiver@example.com
Subject: Test Simple Email
Date: Mon, 25 Mar 2026 10:00:00 +0000
Content-Type: text/plain; charset=UTF-8
Content-Transfer-Encoding: 7bit

This is a simple email body with plain text.
It contains multiple lines of text.

Best regards,
Test Sender`;

  describe('parse() - Email simples com texto', () => {
    it('deve extrair os headers básicos (From, To, Subject)', () => {
      // WHEN: o sistema recebe um arquivo MIME contendo email com corpo de texto
      const result: Email = EmailParserService.parse(simpleEmailContent);

      // THEN: o sistema DEVE extrair os headers (From, To, Subject)
      expect(result.headers).toBeDefined();
      expect(result.headers.from).toBe('sender@example.com');
      expect(result.headers.to).toBe('receiver@example.com');
      expect(result.headers.subject).toBe('Test Simple Email');
    });

    it('deve extrair o header Date quando presente', () => {
      const result: Email = EmailParserService.parse(simpleEmailContent);

      expect(result.headers.date).toBeDefined();
      expect(result.headers.date).toBe('Mon, 25 Mar 2026 10:00:00 +0000');
    });

    it('deve extrair o corpo do email em texto plano', () => {
      const result: Email = EmailParserService.parse(simpleEmailContent);

      expect(result.body).toBeDefined();
      expect(result.body).toContain('This is a simple email body');
    });

    it('não deve conter attachments em email simples', () => {
      const result: Email = EmailParserService.parse(simpleEmailContent);

      expect(result.attachments).toBeDefined();
      expect(result.attachments).toHaveLength(0);
    });

    it('deve incluir metadados do processamento', () => {
      const result: Email = EmailParserService.parse(simpleEmailContent);

      expect(result.metadata).toBeDefined();
      expect(result.metadata.size).toBeGreaterThan(0);
      expect(result.metadata.attachmentCount).toBe(0);
      expect(result.metadata.processingTimeMs).toBeGreaterThanOrEqual(0);
    });
  });

  describe('parseWithValidation() - Validações de formato', () => {
    it('deve aceitar emails dentro do limite de 10MB', () => {
      // Email simples está bem abaixo do limite de 10MB
      expect(() => {
        EmailParserService.parseWithValidation(simpleEmailContent);
      }).not.toThrow();

      const result = EmailParserService.parseWithValidation(simpleEmailContent);
      expect(result.headers).toBeDefined();
    });

    it('deve validar encoding UTF-8', () => {
      expect(() => {
        EmailParserService.validateEncoding(simpleEmailContent);
      }).not.toThrow();
    });
  });

  describe('extractFormattedHeaders() - Formatação de headers', () => {
    it('deve extrair headers básicos formatados', () => {
      const headers = EmailParserService.extractFormattedHeaders(simpleEmailContent);

      expect(headers).toBeDefined();
      // Os headers são retornados em lowercase pelo MimeHeaderParser
      expect(headers.from).toBe('sender@example.com');
      expect(headers.to).toBe('receiver@example.com');
      expect(headers.subject).toBe('Test Simple Email');
    });

    it('deve formatar os headers de forma consistente', () => {
      const headers = EmailParserService.extractFormattedHeaders(simpleEmailContent);

      // Headers devem ser objetos com chaves consistentes
      expect(typeof headers).toBe('object');
      expect(Object.keys(headers).length).toBeGreaterThan(0);
      
      // Verifica se pelo menos os headers básicos estão presentes (em lowercase)
      expect(headers).toHaveProperty('from');
      expect(headers).toHaveProperty('to');
      expect(headers).toHaveProperty('subject');
    });
  });

  describe('Validações de entrada', () => {
    it('deve rejeitar conteúdo vazio', () => {
      expect(() => {
        EmailParserService.parse('');
      }).toThrow(/Conteúdo MIME vazio ou inválido/);
    });

    it('deve rejeitar conteúdo null ou undefined', () => {
      expect(() => {
        EmailParserService.parse(null as any);
      }).toThrow();

      expect(() => {
        EmailParserService.parse(undefined as any);
      }).toThrow();
    });

    it('deve rejeitar conteúdo apenas com espaços em branco', () => {
      expect(() => {
        EmailParserService.parse('   \n  \t  ');
      }).toThrow(/Conteúdo MIME vazio ou inválido/);
    });
  });

  describe('Cenários de edge cases', () => {
    it('deve processar email com múltiplas linhas no corpo', () => {
      const result: Email = EmailParserService.parse(simpleEmailContent);

      expect(result.body).toContain('multiple lines');
      expect(result.body).toContain('Best regards');
    });

    it('deve calcular tamanho correto do email', () => {
      const result: Email = EmailParserService.parse(simpleEmailContent);

      expect(result.metadata.size).toBe(Buffer.byteLength(simpleEmailContent, 'utf-8'));
    });
  });

  describe('Casos específicos de formato', () => {
    it('deve processar email com headers em diferentes formatos', () => {
      const emailWithFoldedHeaders = `From: "John Doe" <john@example.com>
To: jane@example.com,
 bob@example.com
Subject: Test Email with
 Folded Headers

Body content here.`;

      const result = EmailParserService.parse(emailWithFoldedHeaders);

      expect(result.headers).toBeDefined();
      expect(result.headers.from).toContain('john@example.com');
      expect(result.headers.subject).toContain('Test Email with');
    });

    it('deve lidar com conteúdo com caracteres especiais', () => {
      const emailWithSpecialChars = `From: test@example.com
To: dest@example.com
Subject: Tëst with spëcial chars

Conteúdo com acentos: açãõ, ção.
Emojis: 😀 🚀 ✨
Símbolos: €£¥₹`;

      expect(() => {
        EmailParserService.parse(emailWithSpecialChars);
      }).not.toThrow();

      const result = EmailParserService.parse(emailWithSpecialChars);
      expect(result.body).toContain('açãõ');
      expect(result.body).toContain('😀');
    });

    it('deve calcular tamanho correto para diferentes encodings', () => {
      const simpleText = 'Hello World';
      const utf8Text = 'Olá Mundo! 🌍';

      const result1 = EmailParserService.parse(`From: test@test.com\nTo: dest@test.com\n\n${simpleText}`);
      const result2 = EmailParserService.parse(`From: test@test.com\nTo: dest@test.com\n\n${utf8Text}`);

      expect(result1.metadata.size).toBeLessThan(result2.metadata.size);
    });
  });
});
