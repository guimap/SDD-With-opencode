import { AttachmentSavePipeline } from '../../pipelines/AttachmentSavePipeline';
import { IAttachmentStorageStrategy } from '../../interfaces/IAttachmentStorageStrategy';
import { Attachment } from '../../models/Attachment';
import { NotDownloadPathException } from '../../interfaces/IStorageStrategy';

// Mock strategy para testes
class MockSuccessStrategy implements IAttachmentStorageStrategy {
  validateConfiguration(): boolean {
    return true;
  }

  async save(filename: string, _content: string, _overwrite?: boolean): Promise<string> {
    return `/mock/success/${filename}`;
  }
}

class MockFailStrategy implements IAttachmentStorageStrategy {
  validateConfiguration(): boolean {
    throw new NotDownloadPathException('Mock configuration error');
  }

  async save(_filename: string, _content: string, _overwrite?: boolean): Promise<string> {
    throw new Error('Mock save error');
  }
}

class MockPartialFailStrategy implements IAttachmentStorageStrategy {
  private callCount = 0;

  validateConfiguration(): boolean {
    return true;
  }

  async save(filename: string, _content: string, _overwrite?: boolean): Promise<string> {
    this.callCount++;
    if (this.callCount > 1) {
      throw new Error(`Mock partial fail at call ${this.callCount}`);
    }
    return `/mock/partial/${filename}`;
  }
}

describe('AttachmentSavePipeline', () => {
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

  describe('constructor', () => {
    it('deve aceitar strategy válida', () => {
      const mockStrategy = new MockSuccessStrategy();
      
      expect(() => new AttachmentSavePipeline(mockStrategy)).not.toThrow();
    });

    it('deve validar configuration no construtor', () => {
      const mockStrategy = new MockFailStrategy();
      
      expect(() => new AttachmentSavePipeline(mockStrategy)).toThrow(NotDownloadPathException);
      expect(() => new AttachmentSavePipeline(mockStrategy)).toThrow('Mock configuration error');
    });
  });

  describe('save', () => {
    it('deve salvar attachment com sucesso', async () => {
      const mockStrategy = new MockSuccessStrategy();
      const pipeline = new AttachmentSavePipeline(mockStrategy);

      const result = await pipeline.save('document.pdf', 'base64-content');

      expect(result.success).toBe(true);
      expect(result.filename).toBe('document.pdf');
      expect(result.savedPath).toBe('/mock/success/document.pdf');
      expect(result.message).toBe('Arquivo salvo com sucesso');
    });

    it('deve retornar erro quando save falha', async () => {
      const mockStrategy: IAttachmentStorageStrategy = {
        validateConfiguration: () => true,
        save: jest.fn().mockRejectedValue(new Error('Storage failure'))
      };
      
      const pipeline = new AttachmentSavePipeline(mockStrategy);

      const result = await pipeline.save('document.pdf', 'base64-content');

      expect(result.success).toBe(false);
      expect(result.filename).toBe('document.pdf');
      expect(result.savedPath).toBe('');
      expect(result.error).toBe('Storage failure');
    });
  });

  describe('saveMultiple', () => {
    it('deve salvar múltiplos attachments com sucesso', async () => {
      const mockStrategy = new MockSuccessStrategy();
      const pipeline = new AttachmentSavePipeline(mockStrategy);

      const attachments = [
        createValidPdfAttachment('doc1.pdf'),
        createValidPdfAttachment('doc2.pdf'),
        createValidPdfAttachment('doc3.pdf')
      ];

      const results = await pipeline.saveMultiple(attachments);

      expect(results).toHaveLength(3);
      expect(results[0].success).toBe(true);
      expect(results[0].filename).toBe('doc1.pdf');
      expect(results[0].savedPath).toBe('/mock/success/doc1.pdf');
      expect(results[1].success).toBe(true);
      expect(results[1].filename).toBe('doc2.pdf');
      expect(results[2].success).toBe(true);
      expect(results[2].filename).toBe('doc3.pdf');
    });

    it('deve interromper no primeiro erro conforme especificação', async () => {
      const mockStrategy = new MockPartialFailStrategy();
      const pipeline = new AttachmentSavePipeline(mockStrategy);

      const attachments = [
        createValidPdfAttachment('doc1.pdf'),
        createValidPdfAttachment('doc2.pdf'),
        createValidPdfAttachment('doc3.pdf')
      ];

      const results = await pipeline.saveMultiple(attachments);

      expect(results).toHaveLength(2); // Deve parar no segundo erro
      expect(results[0].success).toBe(true);
      expect(results[0].filename).toBe('doc1.pdf');
      expect(results[1].success).toBe(false);
      expect(results[1].filename).toBe('doc2.pdf');
      expect(results[1].error).toContain('Mock partial fail');
    });

    it('deve lidar com array vazio', async () => {
      const mockStrategy = new MockSuccessStrategy();
      const pipeline = new AttachmentSavePipeline(mockStrategy);

      const results = await pipeline.saveMultiple([]);

      expect(results).toHaveLength(0);
    });

    it('deve preservar ordem dos attachments', async () => {
      const mockStrategy = new MockSuccessStrategy();
      const pipeline = new AttachmentSavePipeline(mockStrategy);

      const attachments = [
        createValidPdfAttachment('zebra.pdf'),
        createValidPdfAttachment('alpha.pdf'),
        createValidPdfAttachment('beta.pdf')
      ];

      const results = await pipeline.saveMultiple(attachments);

      expect(results).toHaveLength(3);
      expect(results[0].filename).toBe('zebra.pdf');
      expect(results[1].filename).toBe('alpha.pdf');
      expect(results[2].filename).toBe('beta.pdf');
    });

    it('deve retornar resultado correto para primeiro sucesso antes da falha', async () => {
      const mockStrategy = new MockPartialFailStrategy();
      const pipeline = new AttachmentSavePipeline(mockStrategy);

      const attachments = [
        createValidPdfAttachment('success.pdf'),
        createValidPdfAttachment('fail.pdf')
      ];

      const results = await pipeline.saveMultiple(attachments);

      expect(results).toHaveLength(2);
      expect(results[0].success).toBe(true);
      expect(results[0].savedPath).toBe('/mock/partial/success.pdf');
      expect(results[1].success).toBe(false);
      expect(results[1].error).toContain('Mock partial fail');
    });
  });
});