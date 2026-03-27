import { PdfValidatorService } from '../PdfValidatorService';
import { Attachment } from '../../models/Attachment';
import * as EnvConfig from '../../config/EnvConfig';

jest.mock('../../config/EnvConfig');

const mockedEnvConfig = EnvConfig as jest.Mocked<typeof EnvConfig>;

describe('PdfValidatorService', () => {
  let service: PdfValidatorService;

  beforeEach(() => {
    // Default: getMaxSizeMB respects override, otherwise returns 10
    mockedEnvConfig.getMaxSizeMB.mockImplementation((override?: number) => {
      if (override !== undefined && override > 0) return override;
      return 10;
    });
    service = new PdfValidatorService();
  });

  describe('constructor configuration', () => {
    it('should use default 10MB when no config provided', () => {
      const service = new PdfValidatorService();
      const result = service.validateFileSize(10 * 1024 * 1024); // 10MB
      expect(result).toBe(true);
      
      const overLimit = service.validateFileSize(11 * 1024 * 1024); // 11MB
      expect(overLimit).toBe(false);
    });

    it('should use MAX_ATTACHMENT_SIZE_MB from environment', () => {
      mockedEnvConfig.getMaxSizeMB.mockImplementation((override?: number) => {
        if (override !== undefined && override > 0) return override;
        return 5;
      });
      const service = new PdfValidatorService();
      
      const valid = service.validateFileSize(5 * 1024 * 1024); // 5MB
      expect(valid).toBe(true);
      
      const invalid = service.validateFileSize(6 * 1024 * 1024); // 6MB
      expect(invalid).toBe(false);
    });

    it('should use constructor parameter over environment variable', () => {
      mockedEnvConfig.getMaxSizeMB.mockImplementation((override?: number) => {
        if (override !== undefined && override > 0) return override;
        return 5;
      });
      const service = new PdfValidatorService(15); // 15MB via parameter
      
      const valid = service.validateFileSize(15 * 1024 * 1024); // 15MB
      expect(valid).toBe(true);
      
      const invalid = service.validateFileSize(16 * 1024 * 1024); // 16MB
      expect(invalid).toBe(false);
    });

    it('should handle invalid environment variable gracefully', () => {
      // EnvConfig.getMaxSizeMB handles invalid values and returns default 10
      mockedEnvConfig.getMaxSizeMB.mockReturnValue(10);
      const service = new PdfValidatorService();
      
      // Should fall back to default 10MB
      const result = service.validateFileSize(10 * 1024 * 1024);
      expect(result).toBe(true);
    });

    it('should use custom size for error messages', () => {
      mockedEnvConfig.getMaxSizeMB.mockImplementation((override?: number) => {
        if (override !== undefined && override > 0) return override;
        return 10;
      });
      const service = new PdfValidatorService(3); // 3MB
      const message = service.getSizeErrorMessage(4 * 1024 * 1024); // 4MB
      expect(message).toMatch(/excede o limite de 3\.\d+MB/);
    });
  });

  describe('validate', () => {
    it('should validate a valid PDF attachment', () => {
      // PDF válido com assinatura %PDF- em base64
      const pdfContent = Buffer.from('%PDF-1.5\nFake PDF content\n%%EOF').toString('base64');
      const attachment: Attachment = {
        filename: 'document.pdf',
        mimeType: 'application/pdf',
        content: pdfContent,
        size: 1024,
        isValidPdf: false
      };

      const details = service.validate(attachment);

      expect(details).toBeDefined();
      expect(details.hasPdfSignature).toBe(true);
      expect(details.mimeTypeValidated).toBe(true);
      expect(details.messages).toContain('Assinatura PDF (%PDF-) encontrada');
      expect(details.messages).toContain('MIME type válido: application/pdf');
      expect(attachment.isValidPdf).toBe(true);
    });

    it('should reject invalid PDF without signature', () => {
      const invalidContent = Buffer.from('Not a PDF file').toString('base64');
      const attachment: Attachment = {
        filename: 'fake.pdf',
        mimeType: 'application/pdf',
        content: invalidContent,
        size: 1024,
        isValidPdf: false
      };

      const details = service.validate(attachment);

      expect(details.hasPdfSignature).toBe(false);
      expect(details.messages).toContain('Assinatura PDF (%PDF-) não encontrada');
      expect(attachment.isValidPdf).toBe(false);
    });

    it('should reject attachment with invalid MIME type', () => {
      const pdfContent = Buffer.from('%PDF-1.5\nFake PDF content\n%%EOF').toString('base64');
      const attachment: Attachment = {
        filename: 'document.txt',
        mimeType: 'text/plain',
        content: pdfContent,
        size: 1024,
        isValidPdf: false
      };

      const details = service.validate(attachment);

      expect(details.hasPdfSignature).toBe(true);
      expect(details.mimeTypeValidated).toBe(false);
      expect(details.messages).toContain('MIME type não reconhecido como PDF: text/plain');
      expect(attachment.isValidPdf).toBe(false);
    });

    it('should reject attachment exceeding size limit', () => {
      const pdfContent = Buffer.from('%PDF-1.5\nFake PDF content\n%%EOF').toString('base64');
      const attachment: Attachment = {
        filename: 'large.pdf',
        mimeType: 'application/pdf',
        content: pdfContent,
        size: 11 * 1024 * 1024, // 11MB
        isValidPdf: false
      };

      const details = service.validate(attachment);

      expect(details.hasPdfSignature).toBe(true);
      expect(details.mimeTypeValidated).toBe(true);
      expect(details.messages).toContain(service.getSizeErrorMessage(attachment.size));
      expect(attachment.isValidPdf).toBe(false);
    });

    it('should throw standard error message on validation failure', () => {
      // Simula erro forçando uma exceção interna
      jest.spyOn(service as any, 'validatePdfSignature').mockImplementation(() => {
        throw new Error('Internal validation error');
      });

      const attachment: Attachment = {
        filename: 'test.pdf',
        mimeType: 'application/pdf',
        content: 'valid-base64-content',
        size: 1024,
        isValidPdf: false
      };

      expect(() => {
        service.validate(attachment);
      }).toThrow(/Erro XPTO ocorrido, DEVEMOS lidar com exceção/);
      expect(() => {
        service.validate(attachment);
      }).toThrow(/Internal validation error/);
    });

    it('should handle malformed base64 content gracefully', () => {
      const attachment: Attachment = {
        filename: 'malformed.pdf',
        mimeType: 'application/pdf',
        content: '!!!invalid-base64!!!',
        size: 1024,
        isValidPdf: false
      };

      // O serviço deve lidar com base64 inválido sem crashar
      // validatePdfSignature retorna false em caso de erro
      const details = service.validate(attachment);
      
      expect(details).toBeDefined();
      expect(details.hasPdfSignature).toBe(false);
    });
  });

  describe('validateFileSize', () => {
    it('should accept file under size limit', () => {
      const result = service.validateFileSize(5 * 1024 * 1024); // 5MB
      expect(result).toBe(true);
    });

    it('should reject file over size limit', () => {
      const result = service.validateFileSize(11 * 1024 * 1024); // 11MB
      expect(result).toBe(false);
    });

    it('should accept file exactly at size limit', () => {
      const result = service.validateFileSize(10 * 1024 * 1024); // 10MB
      expect(result).toBe(true);
    });

    it('should respect custom size limit', () => {
      mockedEnvConfig.getMaxSizeMB.mockImplementation((override?: number) => {
        if (override !== undefined && override > 0) return override;
        return 10;
      });
      const customService = new PdfValidatorService(5); // 5MB limit
      
      const valid = customService.validateFileSize(5 * 1024 * 1024); // 5MB
      expect(valid).toBe(true);
      
      const invalid = customService.validateFileSize(6 * 1024 * 1024); // 6MB
      expect(invalid).toBe(false);
    });
  });

  describe('getSizeErrorMessage', () => {
    it('should format size error message correctly with default limit', () => {
      const message = service.getSizeErrorMessage(11 * 1024 * 1024);
      expect(message).toMatch(/11\.\d+MB/);
      expect(message).toMatch(/excede o limite de 10\.\d+MB/);
    });

    it('should format size error message with custom limit', () => {
      mockedEnvConfig.getMaxSizeMB.mockImplementation((override?: number) => {
        if (override !== undefined && override > 0) return override;
        return 10;
      });
      const customService = new PdfValidatorService(7); // 7MB limit
      const message = customService.getSizeErrorMessage(8 * 1024 * 1024);
      expect(message).toMatch(/8\.\d+MB/);
      expect(message).toMatch(/excede o limite de 7\.\d+MB/);
    });
  });

  describe('error handling scenarios', () => {
    it('should handle unexpected errors with standard message', () => {
      jest.spyOn(service as any, 'validatePdfSignature').mockImplementation(() => {
        throw new Error('Unexpected error during validation');
      });

      const attachment: Attachment = {
        filename: 'test.pdf',
        mimeType: 'application/pdf',
        content: 'valid-content',
        size: 1024,
        isValidPdf: false
      };

      expect(() => {
        service.validate(attachment);
      }).toThrow(/Erro XPTO ocorrido, DEVEMOS lidar com exceção/);
    });

    it('should include original error message in exception', () => {
      jest.spyOn(service as any, 'validateMimeType').mockImplementation(() => {
        throw new Error('MIME type validation failed');
      });

      const attachment: Attachment = {
        filename: 'test.pdf',
        mimeType: 'application/pdf',
        content: Buffer.from('%PDF-1.5').toString('base64'),
        size: 1024,
        isValidPdf: false
      };

      try {
        service.validate(attachment);
        throw new Error('Test should have thrown');
      } catch (error: any) {
        expect(error.message).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
        expect(error.message).toContain('MIME type validation failed');
      }
    });
  });

  describe('integration with validation methods', () => {
    it('should validate multiple PDF mime types', () => {
      const validMimeTypes = [
        'application/pdf',
        'application/x-pdf',
        'application/acrobat'
      ];

      const pdfContent = Buffer.from('%PDF-1.5\nContent\n%%EOF').toString('base64');

      for (const mimeType of validMimeTypes) {
        const attachment: Attachment = {
          filename: 'test.pdf',
          mimeType,
          content: pdfContent,
          size: 1024,
          isValidPdf: false
        };

        const details = service.validate(attachment);
        expect(details.mimeTypeValidated).toBe(true);
        expect(details.hasPdfSignature).toBe(true);
        expect(attachment.isValidPdf).toBe(true);
      }
    });

    it('should provide comprehensive validation messages', () => {
      const pdfContent = Buffer.from('%PDF-1.5\nContent\n%%EOF').toString('base64');
      const attachment: Attachment = {
        filename: 'complete.pdf',
        mimeType: 'application/pdf',
        content: pdfContent,
        size: 2048,
        isValidPdf: false
      };

      const details = service.validate(attachment);

      // Verifica que todas as mensagens esperadas estão presentes
      expect(details.messages.length).toBeGreaterThan(0);
      expect(details.messages.some(m => m.includes('Assinatura PDF'))).toBe(true);
      expect(details.messages.some(m => m.includes('MIME type'))).toBe(true);
      expect(details.messages.some(m => m.includes('Tamanho'))).toBe(true);
      expect(details.messages.some(m => m.includes('TODO'))).toBe(true);
      expect(details.messages.some(m => m.includes('PDF considerado válido'))).toBe(true);
    });
  });
});
