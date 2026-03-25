import { EmailParserService } from '../EmailParserService';
import { Email } from '../../models/Email';

describe('EmailParserService', () => {
  // Email simples com texto
  const simpleEmail = `From: sender@example.com
To: recipient@example.com
Subject: Test Email
Date: Mon, 24 Mar 2026 10:00:00 -0300
Content-Type: text/plain; charset=utf-8

This is the body of the email.
Simple text content.`;

  // Email multipart com attachment
  const multipartEmail = `From: sender@example.com
To: recipient@example.com
Subject: Email with Attachment
Date: Mon, 24 Mar 2026 10:00:00 -0300
Content-Type: multipart/mixed; boundary="boundary123"

--boundary123
Content-Type: text/plain; charset=utf-8

This is the email body.

--boundary123
Content-Type: application/pdf
Content-Disposition: attachment; filename="document.pdf"
Content-Transfer-Encoding: base64

JVBERi0xLjUKJYCBgoMKMSAwIG9iago8PAovVHlwZSAvQ2F0YWxvZwovUGFnZXMgMiAwIFIKPj4KZW5k
b2JqCgoyIDAgb2JqCjw8Ci9UeXBlIC9QYWdlcwovS2lkcyBbMyAwIFJdCi9Db3VudCAxCj4+CmVuZG9i
agoKMyAwIG9JqCjw8Ci9UeXBlIC9QYWdlCi9QYXJlbnQgMiAwIFIKPj4KZW5kb2JqCgplbmRzdHJlYW0K
ZW5kb2JqCg==
--boundary123--`;

  // Nota: variável malformedEmail removida pois não é mais usada
  // Os testes usam emails malformados inline

  describe('parse', () => {
    it('should parse simple email with text body', () => {
      const result = EmailParserService.parse(simpleEmail);
      
      expect(result).toBeDefined();
      expect(result.headers.from).toBe('sender@example.com');
      expect(result.headers.to).toBe('recipient@example.com');
      expect(result.headers.subject).toBe('Test Email');
      expect(result.headers.date).toBe('Mon, 24 Mar 2026 10:00:00 -0300');
      expect(result.body).toBe('This is the body of the email.\nSimple text content.');
      expect(result.attachments).toHaveLength(0);
      expect(result.metadata.size).toBeGreaterThan(0);
      expect(result.metadata.attachmentCount).toBe(0);
      expect(result.metadata.pdfCount).toBe(0);
      expect(result.metadata.processedAt).toBeInstanceOf(Date);
      expect(result.metadata.processingTimeMs).toBeGreaterThanOrEqual(0);
    });

    it('should parse multipart email with attachment', () => {
      const result = EmailParserService.parse(multipartEmail);
      
      expect(result).toBeDefined();
      expect(result.headers.from).toBe('sender@example.com');
      expect(result.headers.to).toBe('recipient@example.com');
      expect(result.headers.subject).toBe('Email with Attachment');
      expect(result.body).toBe('This is the email body.');
      expect(result.attachments).toHaveLength(1);
      
      const attachment = result.attachments[0];
      expect(attachment.filename).toBe('document.pdf');
      expect(attachment.mimeType).toBe('application/pdf');
      expect(attachment.size).toBeGreaterThan(0);
      // O conteúdo do PDF está em base64 e agora é decodificado corretamente
      // Deve ser detectado como PDF válido pois começa com %PDF-
      expect(attachment.isValidPdf).toBe(true);
      expect(attachment.content).toBeDefined();
      
      expect(result.metadata.attachmentCount).toBe(1);
      // O conteúdo do PDF é decodificado, então será detectado como PDF válido
      expect(result.metadata.pdfCount).toBe(1);
      expect(result.metadata.totalAttachments).toBe(1);
    });

    it('should handle parsing errors gracefully', () => {
      // Testa que o serviço lança exceção com conteúdo inválido conforme spec
      const invalidContent = 'Not a valid email';
      expect(() => {
        EmailParserService.parse(invalidContent);
      }).toThrow(/Erro XPTO ocorrido, DEVEMOS lidar com exceção/);
    });
  });

  describe('exception handling with standard message', () => {
    it('should throw standard error message when parsing fails', () => {
      // Simula erro forçando uma exceção ao mockar um dos utilitários
      const originalExtractBody = require('../../utils/mime-body-extractor').MimeBodyExtractor.extractBody;
      
      // Força erro no extractBody
      jest.spyOn(require('../../utils/mime-body-extractor').MimeBodyExtractor, 'extractBody')
        .mockImplementation(() => {
          throw new Error('Simulated parsing error');
        });

      const testEmail = `From: test@example.com
To: recipient@example.com
Subject: Test
Content-Type: text/plain

Body`;

      try {
        EmailParserService.parse(testEmail);
        fail('Should have thrown an error');
      } catch (error: any) {
        expect(error.message).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
        expect(error.message).toContain('Simulated parsing error');
      }

      // Restaura implementação original
      require('../../utils/mime-body-extractor').MimeBodyExtractor.extractBody = originalExtractBody;
    });

    it('should include original error message in standard exception', () => {
      // Simula erro nas utilities
      const originalDetectParts = require('../../utils/multipart-detector').MultipartDetector.detectParts;
      
      jest.spyOn(require('../../utils/multipart-detector').MultipartDetector, 'detectParts')
        .mockImplementation(() => {
          throw new Error('Multipart detection failed');
        });

      const testEmail = `From: test@example.com
To: recipient@example.com
Subject: Test

Body`;

      try {
        EmailParserService.parse(testEmail);
        fail('Should have thrown an error');
      } catch (error: any) {
        expect(error.message).toMatch(/Erro XPTO ocorrido, DEVEMOS lidar com exceção.*Multipart detection failed/);
      }

      // Restaura implementação original
      require('../../utils/multipart-detector').MultipartDetector.detectParts = originalDetectParts;
    });

    it('should handle non-Error exceptions with standard message', () => {
      // Simula exceção que não é instância de Error
      const originalParseHeaders = require('../../utils/mime-header-parser').MimeHeaderParser.extractEmailHeaders;
      
      jest.spyOn(require('../../utils/mime-header-parser').MimeHeaderParser, 'extractEmailHeaders')
        .mockImplementation(() => {
          throw 'String exception'; // eslint-disable-line no-throw-literal
        });

      const testEmail = `From: test@example.com
To: recipient@example.com
Subject: Test

Body`;

      try {
        EmailParserService.parse(testEmail);
        fail('Should have thrown an error');
      } catch (error: any) {
        expect(error.message).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
        expect(error.message).toContain('String exception');
      }

      // Restaura implementação original
      require('../../utils/mime-header-parser').MimeHeaderParser.extractEmailHeaders = originalParseHeaders;
    });
  });

  describe('parseWithValidation', () => {
    it('should validate size limit of 10MB', () => {
      // Cria conteúdo grande (11MB)
      const largeContent = 'A'.repeat(11 * 1024 * 1024);
      const largeEmail = `From: sender@example.com
To: recipient@example.com
Subject: Large Email
Content-Type: text/plain

${largeContent}`;

      expect(() => {
        EmailParserService.parseWithValidation(largeEmail);
      }).toThrow(/excede limite de 10MB/);
    });

    it('should handle encoding validation', () => {
      // Testa que validação de encoding não crasha
      const validEmail = `From: sender@example.com
To: recipient@example.com
Subject: Valid Email
Content-Type: text/plain

Hello world`;
      
      expect(() => {
        EmailParserService.parseWithValidation(validEmail);
      }).not.toThrow();
    });

    it('should parse valid email with validation', () => {
      const result = EmailParserService.parseWithValidation(simpleEmail);
      
      expect(result).toBeDefined();
      expect(result.headers.subject).toBe('Test Email');
      expect(result.body).toBeDefined();
    });
  });

  describe('validateSize with environment configuration', () => {
    const originalEnv = process.env;

    beforeEach(() => {
      jest.resetModules();
      process.env = { ...originalEnv };
      delete process.env.MAX_ATTACHMENT_SIZE_MB;
    });

    afterEach(() => {
      process.env = originalEnv;
    });

    it('should use default 10MB when no config provided', () => {
      const smallEmail = 'A'.repeat(5 * 1024 * 1024); // 5MB
      expect(() => {
        EmailParserService.validateSize(smallEmail);
      }).not.toThrow();

      const largeEmail = 'A'.repeat(11 * 1024 * 1024); // 11MB
      expect(() => {
        EmailParserService.validateSize(largeEmail);
      }).toThrow(/excede limite de 10MB/);
    });

    it('should use MAX_ATTACHMENT_SIZE_MB from environment', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = '5';
      
      const validEmail = 'A'.repeat(3 * 1024 * 1024); // 3MB
      expect(() => {
        EmailParserService.validateSize(validEmail);
      }).not.toThrow();
      
      const invalidEmail = 'A'.repeat(6 * 1024 * 1024); // 6MB
      expect(() => {
        EmailParserService.validateSize(invalidEmail);
      }).toThrow(/excede limite de 5MB/);
    });

    it('should use parameter over environment variable', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = '5';
      
      const email = 'A'.repeat(8 * 1024 * 1024); // 8MB
      expect(() => {
        EmailParserService.validateSize(email, 15); // explicit 15MB limit
      }).not.toThrow();
    });

    it('should handle invalid environment variable gracefully', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = 'invalid';
      
      const email = 'A'.repeat(8 * 1024 * 1024); // 8MB
      expect(() => {
        EmailParserService.validateSize(email); // should default to 10MB
      }).not.toThrow();
      
      const largeEmail = 'A'.repeat(11 * 1024 * 1024); // 11MB
      expect(() => {
        EmailParserService.validateSize(largeEmail); // should default to 10MB
      }).toThrow(/excede limite de 10MB/);
    });
  });

  describe('validateSize', () => {
    it('should accept email under size limit', () => {
      const smallEmail = 'A'.repeat(5 * 1024 * 1024); // 5MB
      expect(() => {
        EmailParserService.validateSize(smallEmail, 10);
      }).not.toThrow();
    });

    it('should reject email over size limit', () => {
      const largeEmail = 'A'.repeat(11 * 1024 * 1024); // 11MB
      expect(() => {
        EmailParserService.validateSize(largeEmail, 10);
      }).toThrow(/excede limite de 10MB/);
    });

    it('should show size in error message', () => {
      const largeEmail = 'A'.repeat(11 * 1024 * 1024);
      try {
        EmailParserService.validateSize(largeEmail, 10);
        fail('Should have thrown an error');
      } catch (error: any) {
        expect(error.message).toMatch(/11\.\d+MB/);
      }
    });
  });

  describe('validateEncoding', () => {
    it('should accept valid UTF-8 content', () => {
      const validContent = 'Hello world! Café ☕';
      expect(() => {
        EmailParserService.validateEncoding(validContent);
      }).not.toThrow();
    });

    it('should handle various content types', () => {
      // Testa diferentes tipos de conteúdo
      const contents = [
        'Simple text',
        'Text with accents: áéíóú',
        'Text with emojis: 🚀🌟',
        'Empty string',
        'Text with newlines\nand\t tabs'
      ];
      
      for (const content of contents) {
        expect(() => {
          EmailParserService.validateEncoding(content);
        }).not.toThrow();
      }
    });
  });

  describe('extractFormattedHeaders', () => {
    it('should extract and format basic headers', () => {
      const headers = EmailParserService.extractFormattedHeaders(simpleEmail);
      
      expect(headers.from).toBe('sender@example.com');
      expect(headers.to).toBe('recipient@example.com');
      expect(headers.subject).toBe('Test Email');
      expect(headers.date).toBe('Mon, 24 Mar 2026 10:00:00 -0300');
      expect(headers['content-type']).toBe('text/plain; charset=utf-8');
    });

    it('should include all headers in formatted output', () => {
      const emailWithExtraHeaders = `From: sender@example.com
To: recipient@example.com
Subject: Test
X-Custom-Header: Custom Value
X-Another-Header: Another Value
Content-Type: text/plain

Body`;

      const headers = EmailParserService.extractFormattedHeaders(emailWithExtraHeaders);
      
      expect(headers.from).toBe('sender@example.com');
      expect(headers.to).toBe('recipient@example.com');
      expect(headers.subject).toBe('Test');
      expect(headers['x-custom-header']).toBe('Custom Value');
      expect(headers['x-another-header']).toBe('Another Value');
      expect(headers['content-type']).toBe('text/plain');
    });
  });

  describe('integration with models', () => {
    it('should produce valid Email model', () => {
      const result = EmailParserService.parse(simpleEmail);
      
      // Verifica estrutura do modelo Email
      expect(result).toMatchObject<Email>({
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
      });
    });

    it('should handle email with multiple attachments', () => {
      const multiAttachmentEmail = `From: sender@example.com
To: recipient@example.com
Subject: Multiple Attachments
Content-Type: multipart/mixed; boundary="boundary"

--boundary
Content-Type: text/plain

Body

--boundary
Content-Type: application/pdf
Content-Disposition: attachment; filename="doc1.pdf"

%PDF-1.4
fake pdf content
%%EOF

--boundary
Content-Type: image/jpeg
Content-Disposition: attachment; filename="photo.jpg"

fake jpeg content

--boundary--`;

      const result = EmailParserService.parse(multiAttachmentEmail);
      
      expect(result.attachments).toHaveLength(2);
      expect(result.metadata.attachmentCount).toBe(2);
      expect(result.metadata.pdfCount).toBe(1);
      expect(result.metadata.totalAttachments).toBe(2);
      
      // Verifica que o PDF foi identificado corretamente
      const pdfAttachment = result.attachments.find(a => a.filename === 'doc1.pdf');
      expect(pdfAttachment).toBeDefined();
      expect(pdfAttachment?.isValidPdf).toBe(true);
      
      // Verifica que o JPEG não é marcado como PDF
      const jpegAttachment = result.attachments.find(a => a.filename === 'photo.jpg');
      expect(jpegAttachment).toBeDefined();
      expect(jpegAttachment?.isValidPdf).toBe(false);
    });
  });
});