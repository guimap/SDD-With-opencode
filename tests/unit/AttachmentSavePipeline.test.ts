import { AttachmentSavePipeline } from '../../app/src/pipelines/AttachmentSavePipeline';
import { IAttachmentStorageStrategy } from '../../app/src/interfaces/IAttachmentStorageStrategy';
import { Attachment } from '../../app/src/models/Attachment';

// Mock da estratégia de storage
class MockStorageStrategy implements IAttachmentStorageStrategy {
  private failNext = false;
  private configValid = true;

  setFailNext(fail: boolean) {
    this.failNext = fail;
  }

  setConfigValid(valid: boolean) {
    this.configValid = valid;
  }

  validateConfiguration(): boolean {
    if (!this.configValid) {
      throw new Error('Config invalid');
    }
    return true;
  }

  async save(filename: string, _content: string): Promise<string> {
    if (this.failNext) {
      throw new Error('Save failed');
    }
    return `/saved/${filename}`;
  }
}

describe('AttachmentSavePipeline', () => {
  let mockStrategy: MockStorageStrategy;
  let pipeline: AttachmentSavePipeline;

  beforeEach(() => {
    mockStrategy = new MockStorageStrategy();
    pipeline = new AttachmentSavePipeline(mockStrategy);
  });

  const createValidPdfAttachment = (filename = 'valid.pdf'): Attachment => ({
    filename,
    mimeType: 'application/pdf',
    content: 'JVBERi0xLjQK', // Base64 de "%PDF-1.4\n"
    size: 1024,
    isValidPdf: true,
    validationDetails: {
      hasPdfSignature: true,
      mimeTypeValidated: true,
      contentValidated: true,
      messages: ['PDF válido']
    }
  });

  describe('save', () => {
    it('deve salvar um attachment com sucesso', async () => {
      // Act
      const result = await pipeline.save('document.pdf', 'base64-content');

      // Assert
      expect(result.success).toBe(true);
      expect(result.filename).toBe('document.pdf');
      expect(result.savedPath).toBe('/saved/document.pdf');
      expect(result.message).toBe('Arquivo salvo com sucesso');
    });

    it('deve retornar erro quando salvamento falha', async () => {
      // Arrange
      mockStrategy.setFailNext(true);

      // Act
      const result = await pipeline.save('document.pdf', 'base64-content');

      // Assert
      expect(result.success).toBe(false);
      expect(result.filename).toBe('document.pdf');
      expect(result.savedPath).toBe('');
      expect(result.error).toBe('Save failed');
    });

    it('deve propagar exceção quando configuração é inválida', () => {
      // Arrange
      mockStrategy.setConfigValid(false);

      // Act & Assert
      expect(() => new AttachmentSavePipeline(mockStrategy)).toThrow('Config invalid');
    });
  });

  describe('saveMultiple', () => {
    it('deve salvar múltiplos attachments com sucesso', async () => {
      // Arrange
      const attachments = [
        createValidPdfAttachment('doc1.pdf'),
        createValidPdfAttachment('doc2.pdf')
      ];

      // Act
      const results = await pipeline.saveMultiple(attachments);

      // Assert
      expect(results).toHaveLength(2);
      expect(results[0].success).toBe(true);
      expect(results[0].filename).toBe('doc1.pdf');
      expect(results[0].savedPath).toBe('/saved/doc1.pdf');
      expect(results[1].success).toBe(true);
      expect(results[1].filename).toBe('doc2.pdf');
      expect(results[1].savedPath).toBe('/saved/doc2.pdf');
    });

    it('deve interromper no primeiro erro conforme especificação', async () => {
      // Arrange
      const attachments = [
        createValidPdfAttachment('doc1.pdf'),
        createValidPdfAttachment('doc2.pdf'),
        createValidPdfAttachment('doc3.pdf')
      ];

      // Mock para falhar no segundo save
      let callCount = 0;
      const originalSave = mockStrategy.save.bind(mockStrategy);
      mockStrategy.save = jest.fn().mockImplementation(async (filename: string, content: string) => {
        callCount++;
        if (callCount === 2) {
          throw new Error('Save failed on second attachment');
        }
        return originalSave(filename, content);
      });

      // Act
      const results = await pipeline.saveMultiple(attachments);

      // Assert
      expect(results).toHaveLength(2); // Deve parar no segundo erro
      expect(results[0].success).toBe(true);
      expect(results[0].filename).toBe('doc1.pdf');
      expect(results[1].success).toBe(false);
      expect(results[1].filename).toBe('doc2.pdf');
      expect(results[1].error).toBe('Save failed on second attachment');
    });

    it('deve lidar com array vazio', async () => {
      // Act
      const results = await pipeline.saveMultiple([]);

      // Assert
      expect(results).toHaveLength(0);
    });

    it('deve preservar ordem dos attachments', async () => {
      // Arrange
      const attachments = [
        createValidPdfAttachment('zebra.pdf'),
        createValidPdfAttachment('alpha.pdf'),
        createValidPdfAttachment('beta.pdf')
      ];

      // Act
      const results = await pipeline.saveMultiple(attachments);

      // Assert
      expect(results).toHaveLength(3);
      expect(results[0].filename).toBe('zebra.pdf');
      expect(results[1].filename).toBe('alpha.pdf');
      expect(results[2].filename).toBe('beta.pdf');
    });
  });

  describe('constructor validation', () => {
    it('deve validar configuração no construtor', () => {
      // Arrange
      mockStrategy.setConfigValid(false);

      // Act & Assert
      expect(() => new AttachmentSavePipeline(mockStrategy)).toThrow('Config invalid');
    });

    it('deve aceitar estratégia com configuração válida', () => {
      // Arrange
      mockStrategy.setConfigValid(true);

      // Act & Assert
      expect(() => new AttachmentSavePipeline(mockStrategy)).not.toThrow();
    });
  });
});