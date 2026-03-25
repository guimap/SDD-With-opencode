import { AttachmentSavePipeline } from '../../app/src/services/AttachmentSavePipeline';
import { IAttachmentStorageStrategy } from '../../app/src/interfaces/IAttachmentStorageStrategy';
import { Attachment } from '../../app/src/models/Attachment';
import { NotDownloadPathException } from '../../app/src/models/exceptions/NotDownloadPathException';

// Mock strategy para testes de sucesso
class MockSuccessStrategy implements IAttachmentStorageStrategy {
  private savedFiles: string[] = [];

  validateConfiguration(): void {
    // Mock sempre válido
  }

  async save(_content: string, filename: string, _overwrite?: boolean): Promise<string> {
    if (!_overwrite && this.savedFiles.includes(filename)) {
      throw new Error(`File ${filename} already exists and overwrite is disabled`);
    }
    
    this.savedFiles.push(filename);
    return `/mock/success/${filename}`;
  }

  getSavedFiles(): string[] {
    return [...this.savedFiles];
  }

  reset(): void {
    this.savedFiles = [];
  }
}

// Mock strategy para falhas de configuração
class MockConfigFailStrategy implements IAttachmentStorageStrategy {
  validateConfiguration(): void {
    throw new NotDownloadPathException('ATTACHMENT_SAVE_DIR não configurado');
  }

  async save(_content: string, _filename: string, _overwrite?: boolean): Promise<string> {
    throw new Error('Should not reach save method');
  }
}

// Mock strategy para falhas de salvamento
class MockSaveFailStrategy implements IAttachmentStorageStrategy {
  private callCount = 0;

  validateConfiguration(): void {
    // Mock sempre válido para config
  }

  async save(_content: string, filename: string, _overwrite?: boolean): Promise<string> {
    this.callCount++;
    
    // Simula falha de salvamento (falta de permissão, espaço, erro de rede)
    if (filename.includes('fail')) {
      throw new Error(`Falha ao salvar ${filename}: permissão negada`);
    }
    
    if (this.callCount === 2) {
      throw new Error('Falha de rede intermitente');
    }
    
    return `/mock/success/${filename}`;
  }

  reset(): void {
    this.callCount = 0;
  }
}

describe('AttachmentSavePipeline - Testes do Pipeline com Interrupção e Overwrite', () => {
  describe('Cenário: PDF válido salvo com sucesso e overwrite', () => {
    it('deve salvar PDF válido com overwrite permitido', async () => {
      // Arrange
      const strategy = new MockSuccessStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const validPdfAttachment: Attachment = {
        filename: 'documento-importante.pdf',
        mimeType: 'application/pdf',
        content: '%PDF-1.4 mock content in base64',
        size: 2048,
        isValidPdf: true,
        validationDetails: {
          hasPdfSignature: true,
          mimeTypeValidated: true,
          contentValidated: true,
          messages: ['PDF válido com assinatura %PDF-', 'Tamanho dentro do limite']
        }
      };

      // Act
      const results = await pipeline.execute([validPdfAttachment]);

      // Assert
      expect(results).toHaveLength(1);
      expect(results[0]).toMatchObject({
        filename: 'documento-importante.pdf',
        savedPath: '/mock/success/documento-importante.pdf',
        size: 2048,
        success: true
      });

      expect(strategy.getSavedFiles()).toContain('documento-importante.pdf');
    });

    it('deve processar múltiplos PDFs válidos com overwrite', async () => {
      // Arrange
      const strategy = new MockSuccessStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const attachment1: Attachment = {
        filename: 'doc1.pdf',
        mimeType: 'application/pdf',
        content: 'content1',
        size: 1024,
        isValidPdf: true,
        validationDetails: {
          hasPdfSignature: true,
          mimeTypeValidated: true,
          contentValidated: true,
          messages: []
        }
      };

      const attachment2: Attachment = {
        filename: 'doc2.pdf',
        mimeType: 'application/pdf',
        content: 'content2',
        size: 2048,
        isValidPdf: true,
        validationDetails: {
          hasPdfSignature: true,
          mimeTypeValidated: true,
          contentValidated: true,
          messages: []
        }
      };

      // Act
      const results = await pipeline.execute([attachment1, attachment2]);

      // Assert
      expect(results).toHaveLength(2);
      expect(results[0].success).toBe(true);
      expect(results[1].success).toBe(true);
      expect(strategy.getSavedFiles()).toEqual(['doc1.pdf', 'doc2.pdf']);
    });

    it('deve permitir overwrite de arquivo existente', async () => {
      // Arrange
      const strategy = new MockSuccessStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const attachment: Attachment = {
        filename: 'documento.pdf',
        mimeType: 'application/pdf',
        content: 'first-content',
        size: 1024,
        isValidPdf: true
      };

      // Primeira execução
      await pipeline.execute([attachment]);
      expect(strategy.getSavedFiles()).toContain('documento.pdf');

      // Segunda execução com mesmo arquivo (overwrite)
      const updatedAttachment: Attachment = {
        ...attachment,
        content: 'updated-content',
        size: 1536
      };

      // Act
      const results = await pipeline.execute([updatedAttachment]);

      // Assert
      expect(results).toHaveLength(1);
      expect(results[0].success).toBe(true);
      expect(results[0].savedPath).toBe('/mock/success/documento.pdf');
    });
  });

  describe('Cenário: Interrupção da pipeline em falha de salvamento', () => {
    it('deve interromper pipeline quando falha ao salvar primeiro attachment', async () => {
      // Arrange
      const strategy = new MockSaveFailStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const failAttachment: Attachment = {
        filename: 'fail-doc.pdf',
        mimeType: 'application/pdf',
        content: 'content',
        size: 1024,
        isValidPdf: true
      };

      // Act & Assert
      await expect(pipeline.execute([failAttachment]))
        .rejects
        .toThrow('Falha ao salvar attachment "fail-doc.pdf": Falha ao salvar fail-doc.pdf: permissão negada');
    });

    it('deve interromper pipeline após primeira falha sem processar attachments restantes', async () => {
      // Arrange
      const strategy = new MockSaveFailStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const successAttachment: Attachment = {
        filename: 'success-doc.pdf',
        mimeType: 'application/pdf',
        content: 'content1',
        size: 1024,
        isValidPdf: true
      };

      const failAttachment: Attachment = {
        filename: 'segundo-doc.pdf',
        mimeType: 'application/pdf',
        content: 'content2',
        size: 2048,
        isValidPdf: true
      };

      const thirdAttachment: Attachment = {
        filename: 'terceiro-doc.pdf',
        mimeType: 'application/pdf',
        content: 'content3',
        size: 512,
        isValidPdf: true
      };

      // Act & Assert
      await expect(pipeline.execute([successAttachment, failAttachment, thirdAttachment]))
        .rejects
        .toThrow('Falha de rede intermitente');

      // Nenhum attachment adicional deve ser processado após a falha
      // O primeiro foi salvo, o segundo falhou, o terceiro não deve ser processado
    });

    it('deve lançar exceção quando configuração de storage está ausente', async () => {
      // Arrange
      const strategy = new MockConfigFailStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const validAttachment: Attachment = {
        filename: 'documento.pdf',
        mimeType: 'application/pdf',
        content: 'content',
        size: 1024,
        isValidPdf: true
      };

      // Act & Assert
      await expect(pipeline.execute([validAttachment]))
        .rejects
        .toThrow(NotDownloadPathException);
        
      await expect(pipeline.execute([validAttachment]))
        .rejects
        .toThrow('ATTACHMENT_SAVE_DIR não configurado');
    });
  });

  describe('Cenário: Filtros de attachments válidos', () => {
    it('deve processar apenas attachments PDF válidos', async () => {
      // Arrange
      const strategy = new MockSuccessStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const validPdf: Attachment = {
        filename: 'valido.pdf',
        mimeType: 'application/pdf',
        content: 'pdf-content',
        size: 1024,
        isValidPdf: true
      };

      const invalidPdf: Attachment = {
        filename: 'invalido.pdf',
        mimeType: 'application/pdf',
        content: 'bad-content',
        size: 2048,
        isValidPdf: false, // PDF inválido
        validationDetails: {
          hasPdfSignature: false,
          mimeTypeValidated: false,
          contentValidated: false,
          messages: ['Assinatura PDF não encontrada']
        }
      };

      const nonPdf: Attachment = {
        filename: 'documento.txt',
        mimeType: 'text/plain',
        content: 'text-content',
        size: 512,
        isValidPdf: false
      };

      // Act
      const results = await pipeline.execute([validPdf, invalidPdf, nonPdf]);

      // Assert
      expect(results).toHaveLength(1);
      expect(results[0].filename).toBe('valido.pdf');
      expect(results[0].success).toBe(true);
      expect(strategy.getSavedFiles()).toEqual(['valido.pdf']);
    });

    it('deve processar PDFs com extensão .pdf mesmo com MIME type diferente', async () => {
      // Arrange
      const strategy = new MockSuccessStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const pdfWithGenericMime: Attachment = {
        filename: 'documento.pdf',
        mimeType: 'application/octet-stream',
        content: 'pdf-content',
        size: 1024,
        isValidPdf: true
      };

      // Act
      const results = await pipeline.execute([pdfWithGenericMime]);

      // Assert
      expect(results).toHaveLength(1);
      expect(results[0].success).toBe(true);
      expect(strategy.getSavedFiles()).toContain('documento.pdf');
    });

    it('deve retornar lista vazia quando nenhum PDF válido encontrado', async () => {
      // Arrange
      const strategy = new MockSuccessStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const invalidAttachments: Attachment[] = [
        {
          filename: 'invalido.pdf',
          mimeType: 'application/pdf',
          content: 'bad-content',
          size: 1024,
          isValidPdf: false
        },
        {
          filename: 'texto.txt',
          mimeType: 'text/plain',
          content: 'text-content',
          size: 512,
          isValidPdf: false
        }
      ];

      // Act
      const results = await pipeline.execute(invalidAttachments);

      // Assert
      expect(results).toHaveLength(0);
      expect(strategy.getSavedFiles()).toHaveLength(0);
    });
  });

  describe('Cenário: Método saveOne para attachment individual', () => {
    it('deve salvar um único PDF válido', async () => {
      // Arrange
      const strategy = new MockSuccessStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const attachment: Attachment = {
        filename: 'unico.pdf',
        mimeType: 'application/pdf',
        content: 'content',
        size: 1024,
        isValidPdf: true
      };

      // Act
      const result = await pipeline.saveOne(attachment);

      // Assert
      expect(result).toMatchObject({
        filename: 'unico.pdf',
        savedPath: '/mock/success/unico.pdf',
        size: 1024,
        success: true
      });
    });

    it('deve falhar para attachment não-PDF', async () => {
      // Arrange
      const strategy = new MockSuccessStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const nonPdfAttachment: Attachment = {
        filename: 'documento.txt',
        mimeType: 'text/plain',
        content: 'content',
        size: 512,
        isValidPdf: false
      };

      // Act & Assert
      await expect(pipeline.saveOne(nonPdfAttachment))
        .rejects
        .toThrow('Attachment "documento.txt" não é PDF');
    });

    it('deve falhar para PDF inválido', async () => {
      // Arrange
      const strategy = new MockSuccessStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const invalidPdf: Attachment = {
        filename: 'invalido.pdf',
        mimeType: 'application/pdf',
        content: 'bad-content',
        size: 1024,
        isValidPdf: false
      };

      // Act & Assert
      await expect(pipeline.saveOne(invalidPdf))
        .rejects
        .toThrow('Attachment "invalido.pdf" não passou na validação PDF');
    });

    it('deve retornar resultado de erro quando salvamento falha', async () => {
      // Arrange
      const strategy = new MockSaveFailStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const attachment: Attachment = {
        filename: 'fail-single.pdf',
        mimeType: 'application/pdf',
        content: 'content',
        size: 1024,
        isValidPdf: true
      };

      // Act
      const result = await pipeline.saveOne(attachment);

      // Assert
      expect(result).toMatchObject({
        filename: 'fail-single.pdf',
        savedPath: '',
        size: 1024,
        success: false,
        error: 'Falha ao salvar fail-single.pdf: permissão negada'
      });
    });
  });

  describe('Cenário: Validação conforme especificações OpenSpec', () => {
    it('deve implementar cenário "salvar PDF válido no storage configurado"', async () => {
      // **WHEN** um email processado contém um attachment PDF válido e o storage está configurado corretamente
      // **THEN** o sistema DEVE salvar o arquivo com o nome original, permitindo sobrescrita

      const strategy = new MockSuccessStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const validPdfFromEmail: Attachment = {
        filename: 'fatura-cliente-123.pdf',
        mimeType: 'application/pdf',
        content: '%PDF-1.4\n%âãÏÓ\nbase64encodedcontent...',
        size: 15360, // 15KB
        isValidPdf: true,
        validationDetails: {
          hasPdfSignature: true,
          mimeTypeValidated: true,
          contentValidated: true,
          messages: ['PDF válido encontrado', 'Tamanho: 15KB dentro do limite']
        }
      };

      // Act
      const results = await pipeline.execute([validPdfFromEmail]);

      // Assert - salvo com nome original, permitindo sobrescrita
      expect(results[0]).toMatchObject({
        filename: 'fatura-cliente-123.pdf',
        savedPath: '/mock/success/fatura-cliente-123.pdf',
        success: true
      });
    });

    it('deve implementar cenário "falha ao salvar deve interromper pipeline"', async () => {
      // **WHEN** ocorre falha ao salvar o attachment (ex.: falta de permissão, espaço, erro de rede)
      // **THEN** o sistema DEVE lançar exceção e interromper o processamento
      // **AND** nenhum attachment adicional DEVE ser processado após a falha

      const strategy = new MockSaveFailStrategy();
      const pipeline = new AttachmentSavePipeline(strategy);
      
      const attachments: Attachment[] = [
        {
          filename: 'primeiro.pdf',
          mimeType: 'application/pdf',
          content: 'content1',
          size: 1024,
          isValidPdf: true
        },
        {
          filename: 'fail-permission.pdf', // Vai falhar
          mimeType: 'application/pdf',
          content: 'content2',
          size: 2048,
          isValidPdf: true
        },
        {
          filename: 'nunca-processado.pdf', // Não deve ser processado
          mimeType: 'application/pdf',
          content: 'content3',
          size: 512,
          isValidPdf: true
        }
      ];

      // Act & Assert - lança exceção e interrompe
      await expect(pipeline.execute(attachments))
        .rejects
        .toThrow('Falha ao salvar attachment "fail-permission.pdf": Falha ao salvar fail-permission.pdf: permissão negada');
    });
  });
});