import { EmailProcessorService } from '../../app/src/services/EmailProcessorService';
import * as os from 'os';
import * as fs from 'fs/promises';
import * as path from 'path';

describe('Task 3.2 - Integration Test: PDF Validation Pipeline', () => {
  const originalEnv = process.env;
  let tempDir: string;

  beforeEach(async () => {
    // Create temp directory for tests
    tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'pdf-validation-test-'));
    
    // Setup environment variables for storage
    process.env = {
      ...originalEnv,
      ATTACHMENT_SAVE_DIR: tempDir
    };
  });

  afterEach(async () => {
    // Cleanup temp directory
    try {
      await fs.rm(tempDir, { recursive: true, force: true });
    } catch {
      // Ignore cleanup errors
    }
    
    // Restore original environment
    process.env = originalEnv;
  });

  describe('Only valid PDFs should proceed to save pipeline', () => {
    it('should process emails with valid PDFs and mark them as ready for saving', async () => {
      // Simula um email MIME com PDF válido
      const validMimeContent = `From: sender@example.com
To: recipient@example.com
Subject: Document with PDF
MIME-Version: 1.0
Content-Type: multipart/mixed; boundary="boundary123"

--boundary123
Content-Type: text/plain; charset=utf-8

This email contains a valid PDF attachment.

--boundary123
Content-Type: application/pdf; name="document.pdf"
Content-Transfer-Encoding: base64
Content-Disposition: attachment; filename="document.pdf"

${Buffer.from('%PDF-1.5\nValid PDF content\n%%EOF').toString('base64')}

--boundary123--`;

      // Act
      const result = await EmailProcessorService.processEmail(validMimeContent);

      // Assert
      expect(result.success).toBe(true);
      expect(result.email).toBeDefined();
      expect(result.email!.attachments).toHaveLength(1);
      
      // O PDF deve ter sido validado e marcado como válido
      const pdfAttachment = result.email!.attachments[0];
      expect(pdfAttachment.filename).toBe('document.pdf');
      expect(pdfAttachment.isValidPdf).toBe(true);
      expect(pdfAttachment.validationDetails).toBeDefined();
      expect(pdfAttachment.validationDetails!.hasPdfSignature).toBe(true);
      expect(pdfAttachment.validationDetails!.mimeTypeValidated).toBe(true);
    });

    it('should interrupt processing when PDF lacks valid signature', async () => {
      // Simula um email MIME com arquivo que se diz PDF mas não tem assinatura
      const invalidMimeContent = `From: sender@example.com
To: recipient@example.com
Subject: Invalid PDF
MIME-Version: 1.0
Content-Type: multipart/mixed; boundary="boundary123"

--boundary123
Content-Type: text/plain; charset=utf-8

This email contains an invalid PDF.

--boundary123
Content-Type: application/pdf; name="fake.pdf"
Content-Transfer-Encoding: base64
Content-Disposition: attachment; filename="fake.pdf"

${Buffer.from('This is not a PDF file').toString('base64')}

--boundary123--`;

      // Act
      const result = await EmailProcessorService.processEmail(invalidMimeContent);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('PDF inválido');
      expect(result.error).toContain('fake.pdf');
      expect(result.error).toContain('Assinatura PDF (%PDF-) não encontrada');
    });

    it('should interrupt processing when PDF exceeds size limit', async () => {
      // Cria um PDF que simula tamanho de 11MB nos metadados mas 
      // não no conteúdo real para evitar limite de parser MIME
      const pdfContent = '%PDF-1.5\nFake large PDF content\n%%EOF';
      const base64Content = Buffer.from(pdfContent).toString('base64');
      
      // Vou simular isso mockando o EmailParserService para retornar um attachment com tamanho grande
      const EmailParserService = require('../../app/src/services/EmailParserService');
      const originalParseWithValidation = EmailParserService.EmailParserService.parseWithValidation;
      
      EmailParserService.EmailParserService.parseWithValidation = jest.fn().mockReturnValue({
        headers: { from: 'sender@example.com', to: 'recipient@example.com', subject: 'Large PDF' },
        body: 'This email contains a large PDF.',
        attachments: [{
          filename: 'large.pdf',
          mimeType: 'application/pdf',
          content: base64Content,
          size: 11 * 1024 * 1024, // 11MB
          isValidPdf: false
        }],
        metadata: {
          size: 1000,
          attachmentCount: 1,
          pdfCount: 0,
          processedAt: new Date(),
          processingTimeMs: 100
        }
      });

      const largeMimeContent = 'fake-mime-content'; // Não importa, será mockado

      try {
        // Act
        const result = await EmailProcessorService.processEmail(largeMimeContent);

        // Assert
        expect(result.success).toBe(false);
        expect(result.error).toContain('PDF inválido');
        expect(result.error).toContain('large.pdf');
        expect(result.error).toContain('excede o limite');
      } finally {
        // Restore original method
        EmailParserService.EmailParserService.parseWithValidation = originalParseWithValidation;
      }
    });

    it('should process multiple valid PDFs successfully', async () => {
      const validMimeContentWithMultiplePdfs = `From: sender@example.com
To: recipient@example.com
Subject: Multiple PDFs
MIME-Version: 1.0
Content-Type: multipart/mixed; boundary="boundary123"

--boundary123
Content-Type: text/plain; charset=utf-8

This email contains multiple valid PDFs.

--boundary123
Content-Type: application/pdf; name="doc1.pdf"
Content-Transfer-Encoding: base64
Content-Disposition: attachment; filename="doc1.pdf"

${Buffer.from('%PDF-1.4\nFirst PDF\n%%EOF').toString('base64')}

--boundary123
Content-Type: application/pdf; name="doc2.pdf"
Content-Transfer-Encoding: base64
Content-Disposition: attachment; filename="doc2.pdf"

${Buffer.from('%PDF-1.5\nSecond PDF\n%%EOF').toString('base64')}

--boundary123--`;

      // Act
      const result = await EmailProcessorService.processEmail(validMimeContentWithMultiplePdfs);

      // Assert
      expect(result.success).toBe(true);
      expect(result.email!.attachments).toHaveLength(2);
      
      // Ambos PDFs devem ser válidos e prontos para salvamento
      expect(result.email!.attachments[0].isValidPdf).toBe(true);
      expect(result.email!.attachments[1].isValidPdf).toBe(true);
      
      // Metadados devem refletir os PDFs encontrados
      expect(result.email!.metadata.attachmentCount).toBe(2);
      expect(result.email!.metadata.pdfCount).toBe(2);
    });

    it('should interrupt when one of multiple PDFs is invalid', async () => {
      const mixedMimeContent = `From: sender@example.com
To: recipient@example.com
Subject: Mixed PDFs
MIME-Version: 1.0
Content-Type: multipart/mixed; boundary="boundary123"

--boundary123
Content-Type: text/plain; charset=utf-8

First PDF is valid, second is invalid.

--boundary123
Content-Type: application/pdf; name="valid.pdf"
Content-Transfer-Encoding: base64
Content-Disposition: attachment; filename="valid.pdf"

${Buffer.from('%PDF-1.5\nValid PDF\n%%EOF').toString('base64')}

--boundary123
Content-Type: application/pdf; name="invalid.pdf"
Content-Transfer-Encoding: base64
Content-Disposition: attachment; filename="invalid.pdf"

${Buffer.from('Not a PDF').toString('base64')}

--boundary123--`;

      // Act
      const result = await EmailProcessorService.processEmail(mixedMimeContent);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('PDF inválido');
      expect(result.error).toContain('invalid.pdf');
      
      // O processamento deve ter sido interrompido, não importa qual PDF válido havia antes
    });

    it('should allow non-PDF attachments to pass through without validation', async () => {
      const mixedAttachmentMimeContent = `From: sender@example.com
To: recipient@example.com
Subject: Mixed Attachments
MIME-Version: 1.0
Content-Type: multipart/mixed; boundary="boundary123"

--boundary123
Content-Type: text/plain; charset=utf-8

This email has PDF and non-PDF attachments.

--boundary123
Content-Type: text/plain; name="document.txt"
Content-Transfer-Encoding: base64
Content-Disposition: attachment; filename="document.txt"

${Buffer.from('Plain text file content').toString('base64')}

--boundary123
Content-Type: application/pdf; name="valid.pdf"
Content-Transfer-Encoding: base64
Content-Disposition: attachment; filename="valid.pdf"

${Buffer.from('%PDF-1.5\nValid PDF\n%%EOF').toString('base64')}

--boundary123
Content-Type: image/jpeg; name="photo.jpg"
Content-Transfer-Encoding: base64
Content-Disposition: attachment; filename="photo.jpg"

${Buffer.from('JPEG fake data').toString('base64')}

--boundary123--`;

      // Act
      const result = await EmailProcessorService.processEmail(mixedAttachmentMimeContent);

      // Assert
      expect(result.success).toBe(true);
      expect(result.email!.attachments).toHaveLength(3);
      
      // Apenas o PDF deve ter sido validado
      const txtAttachment = result.email!.attachments.find(a => a.filename === 'document.txt');
      const pdfAttachment = result.email!.attachments.find(a => a.filename === 'valid.pdf');
      const jpgAttachment = result.email!.attachments.find(a => a.filename === 'photo.jpg');
      
      expect(txtAttachment!.isValidPdf).toBe(false); // Não é PDF
      expect(pdfAttachment!.isValidPdf).toBe(true);  // PDF válido
      expect(jpgAttachment!.isValidPdf).toBe(false); // Não é PDF
      
      // Apenas o PDF deve ter validationDetails
      expect(txtAttachment!.validationDetails).toBeUndefined();
      expect(pdfAttachment!.validationDetails).toBeDefined();
      expect(jpgAttachment!.validationDetails).toBeUndefined();
    });
  });

  describe('Error propagation follows spec requirements', () => {
    it('should properly handle validation failures and stop processing', async () => {
      // Teste mais simples - apenas confirma que um PDF claramente inválido 
      // resulta em falha do processamento
      const mimeContentWithBadPdf = `From: sender@example.com
To: recipient@example.com
Subject: Bad PDF
MIME-Version: 1.0
Content-Type: multipart/mixed; boundary="boundary123"

--boundary123
Content-Type: application/pdf; name="corrupted.pdf"
Content-Transfer-Encoding: base64
Content-Disposition: attachment; filename="corrupted.pdf"

${Buffer.from('INVALID PDF CONTENT').toString('base64')}

--boundary123--`;

      // Act
      const result = await EmailProcessorService.processEmail(mimeContentWithBadPdf);

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('PDF inválido');
      expect(result.error).toContain('corrupted.pdf');
    });
  });
});