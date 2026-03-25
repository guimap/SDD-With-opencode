import { EmailParserService } from '../../app/src/services/EmailParserService';
import * as fs from 'fs';
import * as path from 'path';

/**
 * Testes de integração para parser de email com PDF
 * Baseado em spec: openspec/changes/lambda-processador-emails-base/specs/email-processing/spec.md
 * 
 * Requirement: Processar arquivos de email MIME raw
 * Scenario: Processar email com attachment PDF
 */
describe('EmailParserService - Integration with PDF attachment', () => {
  let emailWithPdfContent: string;
  const exampleFilePath = path.join(__dirname, '../../examples/email-with-pdf.mime');

  beforeAll(() => {
    // Carrega arquivo MIME de exemplo com PDF
    emailWithPdfContent = fs.readFileSync(exampleFilePath, 'utf-8');
  });

  describe('Scenario: Processar email com attachment PDF', () => {
    it('THEN should identify attachment as PDF', () => {
      // WHEN: o sistema recebe um arquivo MIME contendo email com attachment PDF
      const result = EmailParserService.parse(emailWithPdfContent);

      // THEN: o sistema DEVE identificar o attachment como PDF
      expect(result.attachments).toHaveLength(1);
      const pdfAttachment = result.attachments[0];
      
      expect(pdfAttachment.mimeType).toBe('application/pdf');
      expect(pdfAttachment.filename).toBe('document.pdf');
    });

    it('AND should extract attachment metadata (filename, size)', () => {
      // WHEN: o sistema recebe um arquivo MIME contendo email com attachment PDF
      const result = EmailParserService.parse(emailWithPdfContent);

      // AND: o sistema DEVE extrair metadados do attachment (filename, size)
      const pdfAttachment = result.attachments[0];
      
      expect(pdfAttachment.filename).toBe('document.pdf');
      expect(pdfAttachment.size).toBeGreaterThan(0);
      expect(pdfAttachment.mimeType).toBe('application/pdf');
      expect(pdfAttachment.content).toBeDefined();
      expect(pdfAttachment.content.length).toBeGreaterThan(0);
    });

    it('AND should validate basic PDF signature (%PDF-)', () => {
      // WHEN: o sistema recebe um arquivo MIME contendo email com attachment PDF
      const result = EmailParserService.parse(emailWithPdfContent);

      // AND: o sistema DEVE validar a assinatura básica do PDF (%PDF-)
      const pdfAttachment = result.attachments[0];
      
      expect(pdfAttachment.isValidPdf).toBe(true);
      expect(pdfAttachment.validationDetails).toBeDefined();
      expect(pdfAttachment.validationDetails?.hasPdfSignature).toBe(true);
    });
  });

  describe('Extract headers from email with PDF', () => {
    it('should extract basic email headers', () => {
      const result = EmailParserService.parse(emailWithPdfContent);
      
      expect(result.headers).toBeDefined();
      expect(result.headers.from).toBe('sender@example.com');
      expect(result.headers.to).toBe('recipient@example.com');
      expect(result.headers.subject).toBe('Email with PDF Attachment');
      expect(result.headers.date).toBe('Mon, 25 Mar 2026 02:00:00 +0000');
    });
  });

  describe('Extract body from email with PDF', () => {
    it('should extract plain text body', () => {
      const result = EmailParserService.parse(emailWithPdfContent);
      
      expect(result.body).toBeDefined();
      expect(result.body).toContain('Hello');
      expect(result.body).toContain('Please find the PDF document attached');
      expect(result.body).toContain('Best regards');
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
      expect(result.metadata.size).toBe(Buffer.byteLength(emailWithPdfContent, 'utf8'));
    });

    it('should track processing time', () => {
      const result = EmailParserService.parse(emailWithPdfContent);
      
      expect(result.metadata.processedAt).toBeInstanceOf(Date);
      expect(result.metadata.processingTimeMs).toBeGreaterThanOrEqual(0);
      expect(result.metadata.processingTimeMs).toBeLessThan(1000); // Should be fast
    });
  });

  describe('PDF content validation', () => {
    it('should decode base64 PDF content correctly', () => {
      const result = EmailParserService.parse(emailWithPdfContent);
      const pdfAttachment = result.attachments[0];
      
      // O conteúdo deve estar em base64 (pode conter quebras de linha)
      expect(pdfAttachment.content).toBeDefined();
      expect(pdfAttachment.content).toMatch(/^[A-Za-z0-9+/=\r\n\s]+$/);
      
      // Deve ser possível decodificar
      const decoded = Buffer.from(pdfAttachment.content, 'base64').toString('utf-8');
      expect(decoded).toContain('%PDF-');
    });

    it('should include validation details', () => {
      const result = EmailParserService.parse(emailWithPdfContent);
      const pdfAttachment = result.attachments[0];
      
      expect(pdfAttachment.validationDetails).toBeDefined();
      expect(pdfAttachment.validationDetails?.hasPdfSignature).toBe(true);
      
      // TODO: Implementar validação de mime type e conteúdo
      // expect(pdfAttachment.validationDetails?.mimeTypeValidated).toBe(true);
      // expect(pdfAttachment.validationDetails?.contentValidated).toBe(true);
    });
  });

  describe('Edge cases', () => {
    it('should handle email with valid size limit', () => {
      // O arquivo de exemplo deve estar abaixo de 10MB
      expect(() => {
        EmailParserService.parseWithValidation(emailWithPdfContent);
      }).not.toThrow();
    });

    it('should handle UTF-8 encoding correctly', () => {
      // Valida que o email está em UTF-8
      expect(() => {
        EmailParserService.validateEncoding(emailWithPdfContent);
      }).not.toThrow();
    });
  });

  describe('Complete parsing workflow', () => {
    it('should parse complete email structure with PDF', () => {
      const result = EmailParserService.parseWithValidation(emailWithPdfContent);
      
      // Verifica estrutura completa
      expect(result).toMatchObject({
        headers: expect.objectContaining({
          from: 'sender@example.com',
          to: 'recipient@example.com',
          subject: 'Email with PDF Attachment',
          date: expect.any(String)
        }),
        body: expect.stringContaining('Hello'),
        attachments: expect.arrayContaining([
          expect.objectContaining({
            filename: 'document.pdf',
            mimeType: 'application/pdf',
            isValidPdf: true,
            size: expect.any(Number),
            content: expect.any(String)
          })
        ]),
        metadata: expect.objectContaining({
          size: expect.any(Number),
          attachmentCount: 1,
          pdfCount: 1,
          processedAt: expect.any(Date),
          processingTimeMs: expect.any(Number)
        })
      });
    });
  });
});
