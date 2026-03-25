import { EmailProcessorService } from '../EmailProcessorService';

describe('EmailProcessorService', () => {
  let service: EmailProcessorService;

  beforeEach(() => {
    service = new EmailProcessorService();
  });

  // Email simples com texto - cenário básico
  const simpleEmail = `From: sender@example.com
To: recipient@example.com
Subject: Test Email
Date: Mon, 24 Mar 2026 10:00:00 -0300
Content-Type: text/plain; charset=utf-8

This is the body of the email.
Simple text content.`;

  // Email multipart com PDF válido
  const emailWithValidPdf = `From: sender@example.com
To: recipient@example.com
Subject: Email with PDF
Date: Mon, 24 Mar 2026 10:00:00 -0300
Content-Type: multipart/mixed; boundary="boundary123"

--boundary123
Content-Type: text/plain; charset=utf-8

This is the email body with PDF attachment.

--boundary123
Content-Type: application/pdf
Content-Disposition: attachment; filename="document.pdf"
Content-Transfer-Encoding: base64

JVBERi0xLjQKJeLjz9MKMyAwIG9iago8PC9GaWx0ZXIvRmxhdGVEZWNvZGUvTGVuZ3RoIDQ5Pj5zdHJlYW0KeJzLSM3JyVcozy/KSVEoLi1SKM8vykkBAKH2B6oKZW5kc3RyZWFtCmVuZG9iagoxIDAgb2JqCjw8L1R5cGUvUGFnZS9QYXJlbnQgNCAwIFIvQ29udGVudHMgMyAwIFI+PgplbmRvYmoKNCAwIG9iago8PC9UeXBlL1BhZ2VzL0NvdW50IDEvS2lkc1sxIDAgUl0+PgplbmRvYmoKMiAwIG9iago8PC9UeXBlL0NhdGFsb2cvUGFnZXMgNCAwIFI+PgplbmRvYmoKdHJhaWxlcgo8PC9TaXplIDUvUm9vdCAyIDAgUj4+CnN0YXJ0eHJlZgo0MDUKJSVFT0YK
--boundary123--`;

  // Email multipart com múltiplos PDFs
  const emailWithMultiplePdfs = `From: sender@example.com
To: recipient@example.com
Subject: Email with Multiple PDFs
Date: Mon, 24 Mar 2026 10:00:00 -0300
Content-Type: multipart/mixed; boundary="boundary456"

--boundary456
Content-Type: text/plain; charset=utf-8

Email with two PDF attachments.

--boundary456
Content-Type: application/pdf
Content-Disposition: attachment; filename="doc1.pdf"
Content-Transfer-Encoding: base64

JVBERi0xLjQKJeLjz9MKMyAwIG9iago8PC9GaWx0ZXIvRmxhdGVEZWNvZGUvTGVuZ3RoIDQ5Pj5zdHJlYW0KeJzLSM3JyVcozy/KSVEoLi1SKM8vykkBAApoB6oKZW5kc3RyZWFtCmVuZG9iagoxIDAgb2JqCjw8L1R5cGUvUGFnZS9QYXJlbnQgNCAwIFIvQ29udGVudHMgMyAwIFI+PgplbmRvYmoKNCAwIG9iago8PC9UeXBlL1BhZ2VzL0NvdW50IDEvS2lkc1sxIDAgUl0+PgplbmRvYmoKMiAwIG9iago8PC9UeXBlL0NhdGFsb2cvUGFnZXMgNCAwIFI+PgplbmRvYmoKdHJhaWxlcgo8PC9TaXplIDUvUm9vdCAyIDAgUj4+CnN0YXJ0eHJlZgo0MDUKJSVFT0YK
--boundary456
Content-Type: application/pdf
Content-Disposition: attachment; filename="doc2.pdf"
Content-Transfer-Encoding: base64

JVBERi0xLjUKJeLjz9MKMyAwIG9iago8PC9GaWx0ZXIvRmxhdGVEZWNvZGUvTGVuZ3RoIDQ5Pj5zdHJlYW0KeJzLSM3JyVcozy/KSVEoLi1SKM8vykkBAApoB6oKZW5kc3RyZWFtCmVuZG9iagoxIDAgb2JqCjw8L1R5cGUvUGFnZS9QYXJlbnQgNCAwIFIvQ29udGVudHMgMyAwIFI+PgplbmRvYmoKNCAwIG9iago8PC9UeXBlL1BhZ2VzL0NvdW50IDEvS2lkc1sxIDAgUl0+PgplbmRvYmoKMiAwIG9iago8PC9UeXBlL0NhdGFsb2cvUGFnZXMgNCAwIFI+PgplbmRvYmoKdHJhaWxlcgo8PC9TaXplIDUvUm9vdCAyIDAgUj4+CnN0YXJ0eHJlZgo0MDUKJSVFT0YK
--boundary456--`;

  // Email com PDF inválido (sem assinatura)
  const emailWithInvalidPdf = `From: sender@example.com
To: recipient@example.com
Subject: Email with Invalid PDF
Date: Mon, 24 Mar 2026 10:00:00 -0300
Content-Type: multipart/mixed; boundary="boundary789"

--boundary789
Content-Type: text/plain; charset=utf-8

Email with invalid PDF.

--boundary789
Content-Type: application/pdf
Content-Disposition: attachment; filename="invalid.pdf"
Content-Transfer-Encoding: base64

aW52YWxpZCBwZGYgY29udGVudA==
--boundary789--`;

  // Email malformado
  const malformedEmail = `From: sender@example.com
Invalid header line without colon
To: recipient@example.com
Subject: Malformed Email`;

  describe('process', () => {
    it('should process simple email successfully', () => {
      const result = service.process(simpleEmail);
      
      expect(result).toBeDefined();
      expect(result.success).toBe(true);
      expect(result.errors).toHaveLength(0);
      expect(result.warnings).toContain('Nenhum attachment encontrado no email');
      expect(result.email).toBeDefined();
      expect(result.email.headers.from).toBe('sender@example.com');
      expect(result.email.headers.to).toBe('recipient@example.com');
      expect(result.email.headers.subject).toBe('Test Email');
      expect(result.email.body).toContain('This is the body');
      expect(result.email.attachments).toHaveLength(0);
      expect(result.email.metadata.attachmentCount).toBe(0);
      expect(result.email.metadata.pdfCount).toBe(0);
    });

    it('should process email with valid PDF attachment', () => {
      const result = service.process(emailWithValidPdf);
      
      expect(result).toBeDefined();
      expect(result.success).toBe(true);
      expect(result.errors).toHaveLength(0);
      expect(result.email.attachments).toHaveLength(1);
      
      const attachment = result.email.attachments[0];
      expect(attachment.filename).toBe('document.pdf');
      expect(attachment.mimeType).toBe('application/pdf');
      expect(attachment.isValidPdf).toBe(true);
      expect(attachment.validationDetails).toBeDefined();
      expect(attachment.validationDetails?.hasPdfSignature).toBe(true);
    });

    it('should process email with multiple PDF attachments', () => {
      const result = service.process(emailWithMultiplePdfs);
      
      expect(result).toBeDefined();
      expect(result.success).toBe(true);
      expect(result.email.attachments.length).toBeGreaterThanOrEqual(2);
      
      // Verifica que os PDFs foram validados
      const pdfAttachments = result.email.attachments.filter(
        att => att.mimeType === 'application/pdf'
      );
      expect(pdfAttachments.length).toBeGreaterThanOrEqual(2);
      
      // Verifica que há mensagem sobre PDFs validados
      const hasValidationMessage = result.warnings.some(
        w => w.includes('PDFs validados com sucesso')
      );
      expect(hasValidationMessage).toBe(true);
    });

    it('should handle email with invalid PDF attachment', () => {
      const result = service.process(emailWithInvalidPdf);
      
      expect(result).toBeDefined();
      expect(result.email.attachments.length).toBeGreaterThanOrEqual(1);
      
      const pdfAttachment = result.email.attachments.find(
        att => att.mimeType === 'application/pdf'
      );
      expect(pdfAttachment).toBeDefined();
      
      // PDF sem assinatura deve ser marcado como inválido
      if (pdfAttachment) {
        expect(pdfAttachment.isValidPdf).toBe(false);
        
        // Deve ter warning sobre PDF inválido
        const hasInvalidPdfWarning = result.warnings.some(
          w => w.includes('PDF inválido') && w.includes('invalid.pdf')
        );
        expect(hasInvalidPdfWarning).toBe(true);
      }
    });

    it('should handle malformed email gracefully', () => {
      const result = service.process(malformedEmail);
      
      expect(result).toBeDefined();
      // Pode ter sucesso ou falha dependendo do quão malformado está
      // Mas não deve lançar exceção não tratada
      expect(result.email).toBeDefined();
    });

    it('should reject email larger than 10MB', () => {
      // Cria email grande (mais de 10MB)
      const largeContent = 'x'.repeat(11 * 1024 * 1024);
      const largeEmail = `From: sender@example.com
To: recipient@example.com
Subject: Large Email

${largeContent}`;
      
      const result = service.process(largeEmail);
      
      expect(result).toBeDefined();
      expect(result.success).toBe(false);
      expect(result.errors.length).toBeGreaterThan(0);
      expect(result.errors[0]).toContain('limite');
    });

    it('should handle parsing errors gracefully', () => {
      // Email vazio é tecnicamente válido (sem headers, sem body)
      // Mas o resultado terá warnings sobre falta de attachments
      const emptyEmail = '';
      
      const result = service.process(emptyEmail);
      
      expect(result).toBeDefined();
      // Email vazio pode ser parseado (não causa erro fatal)
      expect(result.success).toBe(true);
      // Deve ter warning sobre falta de attachments
      expect(result.warnings.length).toBeGreaterThan(0);
    });
  });

  describe('processOrThrow', () => {
    it('should return email when processing succeeds', () => {
      const email = service.processOrThrow(simpleEmail);
      
      expect(email).toBeDefined();
      expect(email.headers.from).toBe('sender@example.com');
      expect(email.headers.to).toBe('recipient@example.com');
    });

    it('should throw exception when processing fails', () => {
      const largeContent = 'x'.repeat(11 * 1024 * 1024);
      const largeEmail = `From: sender@example.com
To: recipient@example.com
Subject: Large Email

${largeContent}`;
      
      expect(() => {
        service.processOrThrow(largeEmail);
      }).toThrow(/Erro XPTO ocorrido, DEVEMOS lidar com exceção/);
    });

    it('should throw exception with proper error message', () => {
      // Email muito grande para causar exceção
      const largeContent = 'x'.repeat(11 * 1024 * 1024);
      const largeEmail = `From: test@test.com\nSubject: Test\n\n${largeContent}`;
      
      expect(() => {
        service.processOrThrow(largeEmail);
      }).toThrow(/Erro XPTO ocorrido, DEVEMOS lidar com exceção/);
    });
  });

  describe('processWithValidation', () => {
    it('should process and validate email successfully', () => {
      const email = service.processWithValidation(simpleEmail);
      
      expect(email).toBeDefined();
      expect(email.headers.from).toBe('sender@example.com');
      expect(email.headers.to).toBe('recipient@example.com');
      expect(email.headers.subject).toBe('Test Email');
    });

    it('should validate PDF attachments in email', () => {
      const email = service.processWithValidation(emailWithValidPdf);
      
      expect(email).toBeDefined();
      expect(email.attachments.length).toBeGreaterThanOrEqual(1);
      
      const pdfAttachment = email.attachments.find(
        att => att.mimeType === 'application/pdf'
      );
      expect(pdfAttachment).toBeDefined();
      if (pdfAttachment) {
        expect(pdfAttachment.validationDetails).toBeDefined();
      }
    });

    it('should throw on invalid email size', () => {
      const largeContent = 'x'.repeat(11 * 1024 * 1024);
      const largeEmail = `From: sender@example.com
To: recipient@example.com
Subject: Large Email

${largeContent}`;
      
      expect(() => {
        service.processWithValidation(largeEmail);
      }).toThrow(/limite/);
    });
  });

  describe('integration with EmailParserService and PdfValidatorService', () => {
    it('should correctly integrate EmailParserService', () => {
      const result = service.process(simpleEmail);
      
      // Verifica que o parsing foi feito corretamente
      expect(result.email.headers).toBeDefined();
      expect(result.email.body).toBeDefined();
      expect(result.email.metadata).toBeDefined();
      expect(result.email.metadata.processedAt).toBeInstanceOf(Date);
      expect(result.email.metadata.processingTimeMs).toBeGreaterThanOrEqual(0);
    });

    it('should correctly integrate PdfValidatorService', () => {
      const result = service.process(emailWithValidPdf);
      
      // Verifica que a validação de PDF foi executada
      expect(result.email.attachments.length).toBeGreaterThanOrEqual(1);
      
      const pdfAttachment = result.email.attachments.find(
        att => att.mimeType === 'application/pdf'
      );
      
      if (pdfAttachment) {
        expect(pdfAttachment.validationDetails).toBeDefined();
        expect(pdfAttachment.validationDetails?.hasPdfSignature).toBeDefined();
        expect(pdfAttachment.validationDetails?.mimeTypeValidated).toBeDefined();
        expect(pdfAttachment.validationDetails?.messages).toBeDefined();
        expect(pdfAttachment.validationDetails?.messages.length).toBeGreaterThan(0);
      }
    });

    it('should handle validation of multiple PDFs', () => {
      const result = service.process(emailWithMultiplePdfs);
      
      const pdfAttachments = result.email.attachments.filter(
        att => att.mimeType === 'application/pdf'
      );
      
      // Todos os PDFs devem ter sido validados
      pdfAttachments.forEach(att => {
        expect(att.validationDetails).toBeDefined();
        expect(att.isValidPdf).toBeDefined();
      });
    });
  });

  describe('error handling and edge cases', () => {
    it('should handle email without attachments', () => {
      const result = service.process(simpleEmail);
      
      expect(result.success).toBe(true);
      expect(result.warnings).toContain('Nenhum attachment encontrado no email');
    });

    it('should handle email with non-PDF attachments', () => {
      const emailWithImage = `From: sender@example.com
To: recipient@example.com
Subject: Email with Image
Content-Type: multipart/mixed; boundary="boundary123"

--boundary123
Content-Type: text/plain

Email body

--boundary123
Content-Type: image/png
Content-Disposition: attachment; filename="image.png"
Content-Transfer-Encoding: base64

iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==
--boundary123--`;
      
      const result = service.process(emailWithImage);
      
      expect(result).toBeDefined();
      expect(result.email.attachments.length).toBeGreaterThanOrEqual(1);
      
      // Deve ter warning sobre nenhum PDF encontrado
      const hasNoPdfWarning = result.warnings.some(
        w => w.includes('Nenhum attachment PDF encontrado')
      );
      expect(hasNoPdfWarning).toBe(true);
    });

    it('should track processing metadata', () => {
      const result = service.process(simpleEmail);
      
      expect(result.email.metadata).toBeDefined();
      expect(result.email.metadata.size).toBeGreaterThan(0);
      expect(result.email.metadata.processedAt).toBeInstanceOf(Date);
      expect(result.email.metadata.processingTimeMs).toBeGreaterThanOrEqual(0);
    });
  });
});
