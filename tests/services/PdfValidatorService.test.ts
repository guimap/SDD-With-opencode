import { PdfValidatorService } from '../../app/src/services/PdfValidatorService';
import { Attachment } from '../../app/src/models/Attachment';

describe('PdfValidatorService', () => {
  let service: PdfValidatorService;

  beforeEach(() => {
    service = new PdfValidatorService();
  });

  describe('validatePdfSignature', () => {
    it('deve retornar true para conteúdo PDF válido', () => {
      // Conteúdo base64 de um PDF simples (apenas assinatura)
      const pdfContent = Buffer.from('%PDF-1.4\n%Test PDF').toString('base64');
      const attachment: Attachment = {
        filename: 'test.pdf',
        mimeType: 'application/pdf',
        content: pdfContent,
        size: 100,
        isValidPdf: false
      };

      const result = service.validate(attachment);
      expect(result.hasPdfSignature).toBe(true);
      expect(result.messages).toContain('Assinatura PDF (%PDF-) encontrada');
    });

    it('deve retornar false para conteúdo não PDF', () => {
      // Conteúdo base64 de texto simples
      const textContent = Buffer.from('Este não é um PDF').toString('base64');
      const attachment: Attachment = {
        filename: 'test.txt',
        mimeType: 'text/plain',
        content: textContent,
        size: 100,
        isValidPdf: false
      };

      const result = service.validate(attachment);
      expect(result.hasPdfSignature).toBe(false);
      expect(result.messages).toContain('Assinatura PDF (%PDF-) não encontrada');
    });

    it('deve retornar false para conteúdo base64 inválido', () => {
      const attachment: Attachment = {
        filename: 'test.pdf',
        mimeType: 'application/pdf',
        content: '!!!base64-inválido!!!',
        size: 100,
        isValidPdf: false
      };

      const result = service.validate(attachment);
      expect(result.hasPdfSignature).toBe(false);
    });
  });

  describe('validateFileSize', () => {
    it('deve retornar true para tamanho dentro do limite', () => {
      expect(service.validateFileSize(5 * 1024 * 1024)).toBe(true); // 5MB
      expect(service.validateFileSize(10 * 1024 * 1024)).toBe(true); // 10MB (limite)
    });

    it('deve retornar false para tamanho acima do limite', () => {
      expect(service.validateFileSize(11 * 1024 * 1024)).toBe(false); // 11MB
      expect(service.validateFileSize(100 * 1024 * 1024)).toBe(false); // 100MB
    });
  });

  describe('getSizeErrorMessage', () => {
    it('deve retornar mensagem de erro formatada', () => {
      const size = 15 * 1024 * 1024; // 15MB
      const message = service.getSizeErrorMessage(size);
      expect(message).toContain('15.00MB');
      expect(message).toContain('10.00MB');
      expect(message).toContain('excede o limite');
    });
  });

  describe('validate mime type', () => {
    it('deve validar mime types de PDF comuns', () => {
      const pdfContent = Buffer.from('%PDF-1.4\n%Test PDF').toString('base64');
      
      const validMimeTypes = [
        'application/pdf',
        'application/x-pdf',
        'application/acrobat',
        'applications/vnd.pdf',
        'text/pdf',
        'text/x-pdf'
      ];

      validMimeTypes.forEach(mimeType => {
        const attachment: Attachment = {
          filename: 'test.pdf',
          mimeType: mimeType,
          content: pdfContent,
          size: 100,
          isValidPdf: false
        };

        const result = service.validate(attachment);
        expect(result.mimeTypeValidated).toBe(true);
        expect(result.messages).toContain(`MIME type válido: ${mimeType}`);
      });
    });

    it('deve rejeitar mime types não PDF', () => {
      const pdfContent = Buffer.from('%PDF-1.4\n%Test PDF').toString('base64');
      
      const invalidMimeTypes = [
        'text/plain',
        'image/jpeg',
        'application/octet-stream',
        'application/zip'
      ];

      invalidMimeTypes.forEach(mimeType => {
        const attachment: Attachment = {
          filename: 'test.pdf',
          mimeType: mimeType,
          content: pdfContent,
          size: 100,
          isValidPdf: false
        };

        const result = service.validate(attachment);
        expect(result.mimeTypeValidated).toBe(false);
        expect(result.messages).toContain(`MIME type não reconhecido como PDF: ${mimeType}`);
      });
    });
  });

  describe('validate integration', () => {
    it('deve atualizar isValidPdf no attachment', () => {
      const pdfContent = Buffer.from('%PDF-1.4\n%Test PDF').toString('base64');
      const attachment: Attachment = {
        filename: 'test.pdf',
        mimeType: 'application/pdf',
        content: pdfContent,
        size: 5 * 1024 * 1024, // 5MB
        isValidPdf: false
      };

      const result = service.validate(attachment);
      expect(attachment.isValidPdf).toBe(true);
      expect(attachment.validationDetails).toBe(result);
      expect(result.messages).toContain('PDF considerado válido com base nas validações disponíveis');
    });

    it('deve marcar como inválido se tamanho exceder limite', () => {
      const pdfContent = Buffer.from('%PDF-1.4\n%Test PDF').toString('base64');
      const attachment: Attachment = {
        filename: 'test.pdf',
        mimeType: 'application/pdf',
        content: pdfContent,
        size: 15 * 1024 * 1024, // 15MB - acima do limite
        isValidPdf: false
      };

      const result = service.validate(attachment);
      expect(attachment.isValidPdf).toBe(false);
      expect(result.messages).toContain('PDF não considerado válido com base nas validações disponíveis');
      // Verifica a mensagem completa de erro de tamanho
      const sizeMessage = result.messages.find(m => m.includes('excede o limite'));
      expect(sizeMessage).toBeDefined();
      expect(sizeMessage).toMatch(/15\.\d+MB.*excede o limite de 10\.\d+MB/);
    });

    it('deve marcar como inválido se mime type for incorreto', () => {
      const pdfContent = Buffer.from('%PDF-1.4\n%Test PDF').toString('base64');
      const attachment: Attachment = {
        filename: 'test.pdf',
        mimeType: 'text/plain', // MIME type incorreto
        content: pdfContent,
        size: 5 * 1024 * 1024, // 5MB
        isValidPdf: false
      };

      const result = service.validate(attachment);
      expect(attachment.isValidPdf).toBe(false);
      expect(result.messages).toContain('MIME type não reconhecido como PDF: text/plain');
    });

    it('deve marcar como inválido se assinatura PDF não for encontrada', () => {
      const textContent = Buffer.from('Este não é um PDF').toString('base64');
      const attachment: Attachment = {
        filename: 'test.pdf',
        mimeType: 'application/pdf',
        content: textContent,
        size: 5 * 1024 * 1024, // 5MB
        isValidPdf: false
      };

      const result = service.validate(attachment);
      expect(attachment.isValidPdf).toBe(false);
      expect(result.messages).toContain('Assinatura PDF (%PDF-) não encontrada');
    });
  });
});