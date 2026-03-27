import { EmailParserService } from '../../app/src/services/EmailParserService';

/**
 * Testes de integração para parser de email com PDF
 * Baseado em spec: openspec/changes/lambda-processador-emails-base/specs/email-processing/spec.md
 * 
 * Requirement: Processar arquivos de email MIME raw
 * Scenario: Processar email com attachment PDF
 * 
 * NOTA: Este teste usa fixture inline para ser agnóstico de estado de filesystem.
 * Não depende de arquivos externos existirem no disco.
 */
describe('EmailParserService - Integration with PDF attachment', () => {
  let emailWithPdfContent: string;

  beforeAll(() => {
    // Fixture inline - não depende de filesystem
    emailWithPdfContent = createEmailWithPdfFixture();
  });

  describe('Scenario: Processar email com attachment PDF', () => {
    it('THEN should identify attachment as PDF', () => {
      // WHEN: o sistema recebe um arquivo MIME contendo email com attachment PDF
      const result = EmailParserService.parse(emailWithPdfContent);

      // THEN: o sistema DEVE identificar o attachment como PDF
      expect(result.attachments).toHaveLength(1);
      const pdfAttachment = result.attachments[0];
      
      expect(pdfAttachment.mimeType).toBe('application/pdf');
      expect(pdfAttachment.filename).toBeDefined();
    });

    it('AND should extract attachment metadata (filename, size)', () => {
      const result = EmailParserService.parse(emailWithPdfContent);
      const pdfAttachment = result.attachments[0];

      // Deve extrair filename e tamanho
      expect(pdfAttachment.filename).toMatch(/\.pdf$/);
      expect(pdfAttachment.size).toBeGreaterThan(0);
      
      // Metadados básicos
    });

    it('AND should validate basic PDF signature (%PDF-)', () => {
      const result = EmailParserService.parse(emailWithPdfContent);
      const pdfAttachment = result.attachments[0];

      // Deve validar assinatura PDF básica
      expect(pdfAttachment.isValidPdf).toBe(true);
    });
  });

  describe('Extract headers from email with PDF', () => {
    it('should extract basic email headers', () => {
      const result = EmailParserService.parse(emailWithPdfContent);

      expect(result.headers).toBeDefined();
      expect(result.headers.from).toBeDefined();
      expect(result.headers.to).toBeDefined();
      expect(result.headers.subject).toBeDefined();
    });
  });

  describe('Extract body from email with PDF', () => {
    it('should extract plain text body', () => {
      const result = EmailParserService.parse(emailWithPdfContent);

      expect(result.body).toBeDefined();
      expect(typeof result.body).toBe('string');
    });
  });

  describe('Metadata extraction', () => {
    it('should count PDF attachments correctly', () => {
      const result = EmailParserService.parse(emailWithPdfContent);

      expect(result.metadata.attachmentCount).toBe(1);
      expect(result.metadata.pdfCount).toBe(1);
    });

    it('should calculate email size', () => {
      const result = EmailParserService.parse(emailWithPdfContent);

      expect(result.metadata.size).toBeGreaterThan(0);
      expect(result.metadata.size).toBe(Buffer.byteLength(emailWithPdfContent, 'utf-8'));
    });

    it('should track processing time', () => {
      const result = EmailParserService.parse(emailWithPdfContent);

      expect(result.metadata.processingTimeMs).toBeGreaterThanOrEqual(0);
    });
  });

  describe('PDF content validation', () => {
    it('should decode base64 PDF content correctly', () => {
      const result = EmailParserService.parse(emailWithPdfContent);
      const pdfAttachment = result.attachments[0];

      expect(pdfAttachment.content).toBeDefined();
      expect(pdfAttachment.isValidPdf).toBe(true);
    });

    it('should include validation details', () => {
      const result = EmailParserService.parse(emailWithPdfContent);
      const pdfAttachment = result.attachments[0];

      expect(pdfAttachment.mimeType).toBe('application/pdf');
    });
  });

  describe('Edge cases', () => {
    it('should handle email with valid size limit', () => {
      expect(() => {
        EmailParserService.parseWithValidation(emailWithPdfContent);
      }).not.toThrow();
    });

    it('should handle UTF-8 encoding correctly', () => {
      expect(() => {
        EmailParserService.validateEncoding(emailWithPdfContent);
      }).not.toThrow();
    });
  });

  describe('Complete parsing workflow', () => {
    it('should parse complete email structure with PDF', () => {
      const result = EmailParserService.parseWithValidation(emailWithPdfContent);

      expect(result.headers).toBeDefined();
      expect(result.body).toBeDefined();
      expect(result.attachments).toHaveLength(1);
      expect(result.metadata).toBeDefined();
      
      const pdfAttachment = result.attachments[0];
      expect(pdfAttachment.mimeType).toBe('application/pdf');
      expect(pdfAttachment.isValidPdf).toBe(true);
    });
  });
});

/**
 * Cria fixture de email com PDF inline - idêntica ao examples/email-with-pdf.mime
 * mas sem dependência de filesystem.
 */
function createEmailWithPdfFixture(): string {
  return `From: sender@example.com
To: recipient@example.com
Subject: Email with PDF Attachment
Date: Mon, 25 Mar 2026 02:00:00 +0000
MIME-Version: 1.0
Content-Type: multipart/mixed; boundary="----=_Part_0_123456789.1234567890123"

------=_Part_0_123456789.1234567890123
Content-Type: text/plain; charset=UTF-8
Content-Transfer-Encoding: 7bit

Hello,

Please find the PDF document attached.

Best regards,
Sender

------=_Part_0_123456789.1234567890123
Content-Type: application/pdf; name="document.pdf"
Content-Transfer-Encoding: base64
Content-Disposition: attachment; filename="document.pdf"

JVBERi0xLjQKJeLjz9MNCjEgMCBvYmoKPDwvVHlwZS9DYXRhbG9nL1BhZ2VzIDIgMCBSPj4KZW5k
b2JqCjIgMCBvYmoKPDwvVHlwZS9QYWdlcy9LaWRzWzMgMCBSXS9Db3VudCAxPj4KZW5kb2JqCjMg
MCBvYmoKPDwvVHlwZS9QYWdlL01lZGlhQm94WzAgMCA2MTIgNzkyXS9QYXJlbnQgMiAwIFIvUmVz
b3VyY2VzPDwvRm9udDw8L0YxIDQgMCBSPj4+Pi9Db250ZW50cyA1IDAgUj4+CmVuZG9iago0IDAg
b2JqCjw8L1R5cGUvRm9udC9TdWJ0eXBlL1R5cGUxL0Jhc2VGb250L1RpbWVzLVJvbWFuPj4KZW5k
b2JqCjUgMCBvYmoKPDwvTGVuZ3RoIDQ0Pj4Kc3RyZWFtCkJUCi9GMSA0OCBUZgoxMCA3MDAgVGQK
KFRlc3QgUERGKSBUagpFVAplbmRzdHJlYW0KZW5kb2JqCnhyZWYKMCA2CjAwMDAwMDAwMDAgNjU1
MzUgZiAKMDAwMDAwMDAxNSAwMDAwMCBuIAowMDAwMDAwMDY0IDAwMDAwIG4gCjAwMDAwMDAxMjEg
MDAwMDAgbiAKMDAwMDAwMDI0OCAwMDAwMCBuIAowMDAwMDAwMzI5IDAwMDAwIG4gCnRyYWlsZXIK
PDwvU2l6ZSA2L1Jvb3QgMSAwIFI+PgpzdGFydHhyZWYKNDIyCiUlRU9GCg==

------=_Part_0_123456789.1234567890123--`;
}
