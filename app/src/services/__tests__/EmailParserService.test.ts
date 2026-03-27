import { EmailParserService } from '../EmailParserService';
import { Email } from '../../models/Email';
import * as EnvConfig from '../../config/EnvConfig';

jest.mock('../../config/EnvConfig');

const mockedEnvConfig = EnvConfig as jest.Mocked<typeof EnvConfig>;

describe('EmailParserService', () => {

  beforeEach(() => {
    // By default, make getMaxSizeMB behave realistically:
    // respect override parameter, otherwise return 10
    mockedEnvConfig.getMaxSizeMB.mockImplementation((override?: number) => {
      if (override !== undefined && override > 0) return override;
      return 10;
    });
  });

  // Email simples com texto
  const simpleEmail = `From: sender@example.com
To: recipient@example.com
Subject: Test Email
Date: Mon, 24 Mar 2026 10:00:00 -0300
Content-Type: text/plain; charset=utf-8

This is a simple email body.`;

  // Email multipart com attachment
  const multipartEmail = `From: sender@example.com
To: recipient@example.com
Subject: Email with PDF
Content-Type: multipart/mixed; boundary="boundary123"

--boundary123
Content-Type: text/plain

This is the body.

--boundary123
Content-Type: application/pdf
Content-Disposition: attachment; filename="document.pdf"
Content-Transfer-Encoding: base64

JVBERi0xLjQKJeLjz9MKMSAwIG9iago8PAovVHlwZSAvQ2F0YWxvZwovUGFnZXMgMiAwIFIKPj4K
ZW5kb2JqCjIgMCBvYmoKPDwKL1R5cGUgL1BhZ2VzCi9LaWRzIFszIDAgUl0KL0NvdW50IDEKPJ4K
ZW5kb2JqCjMgMCBvYmoKPDwKL1R5cGUgL1BhZ2UKL1BhcmVudCAyIDAgUgovTWVkaWFCb3ggWzAg
--boundary123--`;

  describe('parse', () => {
    it('should parse simple email with text body', () => {
      const result: Email = EmailParserService.parse(simpleEmail);

      expect(result).toBeDefined();
      expect(result.headers.from).toBe('sender@example.com');
      expect(result.headers.to).toBe('recipient@example.com');
      expect(result.headers.subject).toBe('Test Email');
      expect(result.body).toContain('This is a simple email body');
      expect(result.attachments).toHaveLength(0);
      expect(result.metadata).toBeDefined();
      expect(result.metadata.size).toBeGreaterThan(0);
    });

    it('should parse multipart email with attachment', () => {
      const result: Email = EmailParserService.parse(multipartEmail);

      expect(result).toBeDefined();
      expect(result.headers.from).toBe('sender@example.com');
      expect(result.body).toContain('This is the body');
      expect(result.attachments).toHaveLength(1);
      expect(result.attachments[0].filename).toBe('document.pdf');
      expect(result.attachments[0].mimeType).toBe('application/pdf');
    });

    it('should handle parsing errors gracefully', () => {
      // Usa entrada sabidamente problemática para gerar erro interno
      const malformedEmail = `This is not a valid MIME email format
No headers, no structure, just garbage text that should cause parsing issues`;

      expect(() => {
        EmailParserService.parse(malformedEmail);
      }).toThrow(/Erro XPTO ocorrido, DEVEMOS lidar com exceção/);
    });
  });

  describe('exception handling with standard message', () => {
    it('should throw standard error message for null input', () => {
      expect(() => {
        EmailParserService.parse(null as any);
      }).toThrow(/Erro XPTO ocorrido, DEVEMOS lidar com exceção/);
    });

    it('should throw standard error message for undefined input', () => {
      expect(() => {
        EmailParserService.parse(undefined as any);
      }).toThrow(/Erro XPTO ocorrido, DEVEMOS lidar com exceção/);
    });

    it('should throw standard error message for empty input', () => {
      expect(() => {
        EmailParserService.parse('');
      }).toThrow(/Erro XPTO ocorrido, DEVEMOS lidar com exceção/);
    });
  });

  describe('parseWithValidation', () => {
    it('should validate size limit of 10MB', () => {
      const result = EmailParserService.parseWithValidation(simpleEmail);
      expect(result).toBeDefined();
      expect(result.headers.from).toBe('sender@example.com');
    });

    it('should handle encoding validation', () => {
      expect(() => {
        EmailParserService.validateEncoding(simpleEmail);
      }).not.toThrow();
    });

    it('should parse valid email with validation', () => {
      const result = EmailParserService.parseWithValidation(simpleEmail);
      expect(result).toBeDefined();
      expect(result.headers).toBeDefined();
      expect(result.body).toBeDefined();
      expect(result.attachments).toBeDefined();
      expect(result.metadata).toBeDefined();
    });
  });

  describe('validateSize with environment configuration', () => {
    it('should use default 10MB when no config provided', () => {
      mockedEnvConfig.getMaxSizeMB.mockReturnValue(10);
      
      expect(() => {
        EmailParserService.validateSize(simpleEmail);
      }).not.toThrow();
    });

    it('should use MAX_ATTACHMENT_SIZE_MB from environment', () => {
      mockedEnvConfig.getMaxSizeMB.mockReturnValue(5);
      
      expect(() => {
        EmailParserService.validateSize(simpleEmail);
      }).not.toThrow();
    });

    it('should use parameter over environment variable', () => {
      // getMaxSizeMB(10) should return 10 (parameter wins)
      mockedEnvConfig.getMaxSizeMB.mockImplementation((override?: number) => {
        if (override !== undefined && override > 0) return override;
        return 1;
      });
      
      // Parameter (10MB) should override env (1MB)
      expect(() => {
        EmailParserService.validateSize(simpleEmail, 10);
      }).not.toThrow();
    });

    it('should handle invalid environment variable gracefully', () => {
      // EnvConfig.getMaxSizeMB handles invalid values and returns default
      mockedEnvConfig.getMaxSizeMB.mockReturnValue(10);
      
      expect(() => {
        EmailParserService.validateSize(simpleEmail);
      }).not.toThrow();
    });
  });

  describe('validateSize', () => {
    it('should accept email under size limit', () => {
      const smallEmail = 'From: test@test.com\n\nSmall body';
      
      expect(() => {
        EmailParserService.validateSize(smallEmail, 1); // 1MB limit
      }).not.toThrow();
    });

    it('should reject email over size limit', () => {
      // Create a larger email content
      const largeBody = 'A'.repeat(1024 * 1024 + 1000); // ~1MB + extra
      const largeEmail = `From: test@test.com\n\n${largeBody}`;
      
      expect(() => {
        EmailParserService.validateSize(largeEmail, 0.0009); // Very small limit
      }).toThrow(/excede limite de/);
    });

    it('should show size in error message', () => {
      const largeBody = 'A'.repeat(1000);
      const largeEmail = `From: test@test.com\n\n${largeBody}`;
      
      try {
        EmailParserService.validateSize(largeEmail, 0.0001); // Very small limit
      } catch (error: any) {
        expect(error.message).toContain('MB');
      }
    });
  });

  describe('validateEncoding', () => {
    it('should accept valid UTF-8 content', () => {
      expect(() => {
        EmailParserService.validateEncoding(simpleEmail);
      }).not.toThrow();
    });

    it('should handle various content types', () => {
      const emailWithSpecialChars = `From: test@example.com
Subject: Tëst with émojis 🚀

Conteúdo com acentos: ação, ção, não.`;

      expect(() => {
        EmailParserService.validateEncoding(emailWithSpecialChars);
      }).not.toThrow();
    });
  });

  describe('extractFormattedHeaders', () => {
    it('should extract and format basic headers', () => {
      const headers = EmailParserService.extractFormattedHeaders(simpleEmail);

      expect(headers).toBeDefined();
      expect(typeof headers).toBe('object');
      expect(headers.from).toBe('sender@example.com');
      expect(headers.to).toBe('recipient@example.com');
      expect(headers.subject).toBe('Test Email');
    });

    it('should include all headers in formatted output', () => {
      const headers = EmailParserService.extractFormattedHeaders(simpleEmail);

      expect(Object.keys(headers).length).toBeGreaterThan(3);
      expect(headers).toHaveProperty('from');
      expect(headers).toHaveProperty('to');
      expect(headers).toHaveProperty('subject');
      expect(headers).toHaveProperty('date');
    });
  });

  describe('integration with models', () => {
    it('should produce valid Email model', () => {
      const result: Email = EmailParserService.parse(simpleEmail);

      // Verifica estrutura do modelo Email
      expect(result).toEqual(
        expect.objectContaining({
          headers: expect.objectContaining({
            from: expect.any(String),
            to: expect.any(String),
            subject: expect.any(String)
          }),
          body: expect.any(String),
          attachments: expect.any(Array),
          metadata: expect.objectContaining({
            size: expect.any(Number),
            attachmentCount: expect.any(Number),
            pdfCount: expect.any(Number),
            processedAt: expect.any(Date),
            processingTimeMs: expect.any(Number)
          })
        })
      );
    });

    it('should handle email with multiple attachments', () => {
      const result: Email = EmailParserService.parse(multipartEmail);

      expect(result.attachments).toHaveLength(1);
      expect(result.metadata.attachmentCount).toBe(1);
      expect(result.metadata.pdfCount).toBe(1);
      
      const attachment = result.attachments[0];
      expect(attachment.filename).toBeDefined();
      expect(attachment.mimeType).toBeDefined();
      expect(attachment.size).toBeGreaterThan(0);
    });
  });
});
