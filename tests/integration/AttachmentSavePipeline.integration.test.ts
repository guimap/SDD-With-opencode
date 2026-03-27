import { AttachmentSavePipeline } from '../../app/src/services/AttachmentSavePipeline';
import { IAttachmentStorageStrategy } from '../../app/src/interfaces/IAttachmentStorageStrategy';
import { Attachment } from '../../app/src/models/Attachment';
import { NotDownloadPathException } from '../../app/src/models/exceptions/NotDownloadPathException';

/**
 * Testes de integração do Pipeline de Salvamento de Attachments
 * 
 * Foca especificamente nos cenários de interrupção em falha de salvamento
 * e sucesso com overwrite conforme especificações.
 */

// Mock de estratégia Local Storage para testes de integração
class MockLocalStorageStrategy implements IAttachmentStorageStrategy {
  private saveDir: string | null;
  private savedFiles: Map<string, string> = new Map();

  constructor(saveDir: string | null = '/tmp/attachments') {
    this.saveDir = saveDir;
  }

  validateConfiguration(): boolean {
    if (!this.saveDir) {
      throw new NotDownloadPathException('ATTACHMENT_SAVE_DIR não definido - configuração obrigatória ausente');
    }
    return true;
  }

  async save(content: string, filename: string, _overwrite: boolean = true): Promise<string> {
    if (!_overwrite && this.savedFiles.has(filename)) {
      throw new Error(`Arquivo ${filename} já existe e overwrite não permitido`);
    }

    // Simula falhas específicas de sistema de arquivos
    if (filename.includes('no-permission')) {
      throw new Error('Permissão negada ao escrever arquivo');
    }
    
    if (filename.includes('disk-full')) {
      throw new Error('Espaço insuficiente no dispositivo');
    }

    if (filename.includes('network-error')) {
      throw new Error('Falha de conectividade de rede');
    }

    const fullPath = `${this.saveDir}/${filename}`;
    this.savedFiles.set(filename, content);
    return fullPath;
  }

  getSavedFiles(): Map<string, string> {
    return new Map(this.savedFiles);
  }

  reset(): void {
    this.savedFiles.clear();
  }
}

// Mock de estratégia S3 Storage para testes de integração
class MockS3StorageStrategy implements IAttachmentStorageStrategy {
  private bucket: string | null;
  private prefix: string;
  private savedFiles: Map<string, string> = new Map();

  constructor(bucket: string | null = 'attachments-bucket', prefix: string = 'pdfs/') {
    this.bucket = bucket;
    this.prefix = prefix;
  }

  validateConfiguration(): boolean {
    if (!this.bucket) {
      throw new NotDownloadPathException('ATTACHMENT_BUCKET não definido - configuração S3 obrigatória ausente');
    }
    return true;
  }

  async save(content: string, filename: string, _overwrite: boolean = true): Promise<string> {
    // S3 confia no versionamento para overwrite
    
    // Simula falhas específicas do S3
    if (filename.includes('s3-access-denied')) {
      throw new Error('Access Denied: Insufficient permissions for S3 operation');
    }

    if (filename.includes('s3-network')) {
      throw new Error('Network error: Unable to reach S3 endpoint');
    }

    const s3Key = `${this.prefix}${filename}`;
    this.savedFiles.set(s3Key, content);
    return `s3://${this.bucket}/${s3Key}`;
  }

  getSavedFiles(): Map<string, string> {
    return new Map(this.savedFiles);
  }

  reset(): void {
    this.savedFiles.clear();
  }
}

describe('Pipeline de Salvamento - Testes de Integração: Interrupção e Overwrite', () => {
  
  describe('Cenário de Sucesso: Storage Local com Overwrite', () => {
    let localStrategy: MockLocalStorageStrategy;
    let pipeline: AttachmentSavePipeline;

    beforeEach(() => {
      localStrategy = new MockLocalStorageStrategy('/tmp/email-attachments');
      pipeline = new AttachmentSavePipeline(localStrategy);
    });

    it('deve salvar múltiplos PDFs válidos no filesystem local', async () => {
      // Simula cenário real: email com múltiplos attachments PDF válidos
      const attachmentsFromEmail: Attachment[] = [
        {
          filename: 'contrato-assinado.pdf',
          mimeType: 'application/pdf',
          content: '%PDF-1.4\ncontrato content...',
          size: 524288, // 512KB
          isValidPdf: true,
          validationDetails: {
            hasPdfSignature: true,
            mimeTypeValidated: true,
            contentValidated: true,
            messages: ['PDF válido com assinatura %PDF-1.4']
          }
        },
        {
          filename: 'anexo-documentacao.pdf',
          mimeType: 'application/pdf', 
          content: '%PDF-1.7\ndocumentacao content...',
          size: 1048576, // 1MB
          isValidPdf: true,
          validationDetails: {
            hasPdfSignature: true,
            mimeTypeValidated: true,
            contentValidated: true,
            messages: ['PDF v1.7 válido', 'Tamanho dentro do limite']
          }
        }
      ];

      // Act
      const results = await pipeline.execute(attachmentsFromEmail);

      // Assert
      expect(results).toHaveLength(2);
      
      expect(results[0]).toMatchObject({
        filename: 'contrato-assinado.pdf',
        savedPath: '/tmp/email-attachments/contrato-assinado.pdf',
        size: 524288,
        success: true
      });

      expect(results[1]).toMatchObject({
        filename: 'anexo-documentacao.pdf',
        savedPath: '/tmp/email-attachments/anexo-documentacao.pdf',
        size: 1048576,
        success: true
      });

      // Verifica se foram salvos no mock storage
      const savedFiles = localStrategy.getSavedFiles();
      expect(savedFiles.size).toBe(2);
      expect(savedFiles.has('contrato-assinado.pdf')).toBe(true);
      expect(savedFiles.has('anexo-documentacao.pdf')).toBe(true);
    });

    it('deve permitir overwrite de PDF existente', async () => {
      const attachment: Attachment = {
        filename: 'documento-atualizado.pdf',
        mimeType: 'application/pdf',
        content: 'versao-1-content',
        size: 2048,
        isValidPdf: true
      };

      // Primeira execução
      await pipeline.execute([attachment]);
      expect(localStrategy.getSavedFiles().get('documento-atualizado.pdf')).toBe('versao-1-content');

      // Segunda execução com conteúdo atualizado
      const updatedAttachment: Attachment = {
        ...attachment,
        content: 'versao-2-content-atualizada',
        size: 3072
      };

      // Act
      const results = await pipeline.execute([updatedAttachment]);

      // Assert
      expect(results[0].success).toBe(true);
      expect(results[0].savedPath).toBe('/tmp/email-attachments/documento-atualizado.pdf');
      
      // Verifica overwrite
      expect(localStrategy.getSavedFiles().get('documento-atualizado.pdf')).toBe('versao-2-content-atualizada');
    });
  });

  describe('Cenário de Sucesso: Storage S3 com Versionamento', () => {
    let s3Strategy: MockS3StorageStrategy;
    let pipeline: AttachmentSavePipeline;

    beforeEach(() => {
      s3Strategy = new MockS3StorageStrategy('production-attachments', 'emails/pdfs/');
      pipeline = new AttachmentSavePipeline(s3Strategy);
    });

    it('deve salvar PDF no S3 usando bucket e prefix configurados', async () => {
      const attachment: Attachment = {
        filename: 'relatorio-mensal.pdf',
        mimeType: 'application/pdf',
        content: '%PDF-1.6\nrelatorio content...',
        size: 2097152, // 2MB
        isValidPdf: true
      };

      // Act
      const results = await pipeline.execute([attachment]);

      // Assert
      expect(results[0]).toMatchObject({
        filename: 'relatorio-mensal.pdf',
        savedPath: 's3://production-attachments/emails/pdfs/relatorio-mensal.pdf',
        size: 2097152,
        success: true
      });

      // Verifica no S3 mock
      const savedFiles = s3Strategy.getSavedFiles();
      expect(savedFiles.has('emails/pdfs/relatorio-mensal.pdf')).toBe(true);
    });

    it('deve confiar no versionamento S3 para overwrite', async () => {
      const attachment: Attachment = {
        filename: 'documento-versionado.pdf',
        mimeType: 'application/pdf',
        content: 'v1-content',
        size: 1024,
        isValidPdf: true
      };

      // Múltiplas execuções do mesmo arquivo
      await pipeline.execute([attachment]);
      
      const updatedAttachment = { ...attachment, content: 'v2-content' };
      const results = await pipeline.execute([updatedAttachment]);

      // Assert - S3 permite overwrite/versionamento
      expect(results[0].success).toBe(true);
      expect(results[0].savedPath).toBe('s3://production-attachments/emails/pdfs/documento-versionado.pdf');
    });
  });

  describe('Cenário de Falha: Interrupção da Pipeline', () => {
    
    describe('Falhas de Configuração', () => {
      it('deve interromper antes do processamento quando ATTACHMENT_SAVE_DIR ausente', async () => {
        // Storage local sem diretório configurado
        const invalidStrategy = new MockLocalStorageStrategy(null);
        const pipeline = new AttachmentSavePipeline(invalidStrategy);

        const attachment: Attachment = {
          filename: 'documento.pdf',
          mimeType: 'application/pdf',
          content: 'content',
          size: 1024,
          isValidPdf: true
        };

        // Act & Assert
        await expect(pipeline.execute([attachment]))
          .rejects
          .toThrow(NotDownloadPathException);
          
        await expect(pipeline.execute([attachment]))
          .rejects
          .toThrow('ATTACHMENT_SAVE_DIR não definido - configuração obrigatória ausente');
      });

      it('deve interromper antes do processamento quando ATTACHMENT_BUCKET ausente', async () => {
        // Storage S3 sem bucket configurado
        const invalidS3Strategy = new MockS3StorageStrategy(null);
        const pipeline = new AttachmentSavePipeline(invalidS3Strategy);

        const attachment: Attachment = {
          filename: 'documento.pdf',
          mimeType: 'application/pdf',
          content: 'content',
          size: 1024,
          isValidPdf: true
        };

        // Act & Assert
        await expect(pipeline.execute([attachment]))
          .rejects
          .toThrow('ATTACHMENT_BUCKET não definido - configuração S3 obrigatória ausente');
      });
    });

    describe('Falhas de Sistema de Arquivos', () => {
      let localStrategy: MockLocalStorageStrategy;
      let pipeline: AttachmentSavePipeline;

      beforeEach(() => {
        localStrategy = new MockLocalStorageStrategy('/tmp/attachments');
        pipeline = new AttachmentSavePipeline(localStrategy);
      });

      it('deve interromper pipeline em falha de permissão', async () => {
        const attachments: Attachment[] = [
          {
            filename: 'documento-ok.pdf',
            mimeType: 'application/pdf',
            content: 'content1',
            size: 1024,
            isValidPdf: true
          },
          {
            filename: 'arquivo-no-permission.pdf', // Vai falhar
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

        // Act & Assert
        await expect(pipeline.execute(attachments))
          .rejects
          .toThrow('Falha ao salvar attachment "arquivo-no-permission.pdf": Permissão negada ao escrever arquivo');

        // Verifica que apenas o primeiro foi salvo
        const savedFiles = localStrategy.getSavedFiles();
        expect(savedFiles.has('documento-ok.pdf')).toBe(true);
        expect(savedFiles.has('arquivo-no-permission.pdf')).toBe(false);
        expect(savedFiles.has('nunca-processado.pdf')).toBe(false);
      });

      it('deve interromper pipeline quando disco está cheio', async () => {
        const attachment: Attachment = {
          filename: 'arquivo-disk-full.pdf',
          mimeType: 'application/pdf',
          content: 'large-content',
          size: 10485760, // 10MB
          isValidPdf: true
        };

        // Act & Assert
        await expect(pipeline.execute([attachment]))
          .rejects
          .toThrow('Falha ao salvar attachment "arquivo-disk-full.pdf": Espaço insuficiente no dispositivo');
      });
    });

    describe('Falhas de Rede S3', () => {
      let s3Strategy: MockS3StorageStrategy;
      let pipeline: AttachmentSavePipeline;

      beforeEach(() => {
        s3Strategy = new MockS3StorageStrategy('test-bucket');
        pipeline = new AttachmentSavePipeline(s3Strategy);
      });

      it('deve interromper pipeline em falha de acesso S3', async () => {
        const attachment: Attachment = {
          filename: 'documento-s3-access-denied.pdf',
          mimeType: 'application/pdf',
          content: 'content',
          size: 1024,
          isValidPdf: true
        };

        // Act & Assert
        await expect(pipeline.execute([attachment]))
          .rejects
          .toThrow('Falha ao salvar attachment "documento-s3-access-denied.pdf": Access Denied: Insufficient permissions for S3 operation');
      });

      it('deve interromper pipeline em falha de rede S3', async () => {
        const attachment: Attachment = {
          filename: 'arquivo-s3-network.pdf',
          mimeType: 'application/pdf',
          content: 'content',
          size: 2048,
          isValidPdf: true
        };

        // Act & Assert
        await expect(pipeline.execute([attachment]))
          .rejects
          .toThrow('Falha ao salvar attachment "arquivo-s3-network.pdf": Network error: Unable to reach S3 endpoint');
      });
    });
  });

  describe('Cenário de Validação: Conformidade com Especificações', () => {
    
    it('deve implementar "sistema DEVE salvar o arquivo com o nome original, permitindo sobrescrita"', async () => {
      const localStrategy = new MockLocalStorageStrategy('/storage/attachments');
      const pipeline = new AttachmentSavePipeline(localStrategy);
      
      // Email processado contém attachment PDF válido e storage configurado
      const emailAttachment: Attachment = {
        filename: 'proposta-comercial-original.pdf', // Nome original preservado
        mimeType: 'application/pdf',
        content: '%PDF-1.4\nproposta content',
        size: 1048576,
        isValidPdf: true,
        validationDetails: {
          hasPdfSignature: true,
          mimeTypeValidated: true,
          contentValidated: true,
          messages: []
        }
      };

      // Act
      const results = await pipeline.execute([emailAttachment]);

      // Assert - nome original preservado
      expect(results[0].filename).toBe('proposta-comercial-original.pdf');
      expect(results[0].savedPath).toBe('/storage/attachments/proposta-comercial-original.pdf');
      expect(results[0].success).toBe(true);
    });

    it('deve implementar "sistema DEVE lançar exceção e interromper o processamento"', async () => {
      const localStrategy = new MockLocalStorageStrategy('/storage/attachments');
      const pipeline = new AttachmentSavePipeline(localStrategy);
      
      const attachments: Attachment[] = [
        {
          filename: 'valido-1.pdf',
          mimeType: 'application/pdf',
          content: 'content1',
          size: 1024,
          isValidPdf: true
        },
        {
          filename: 'falha-no-permission.pdf', // Falta de permissão
          mimeType: 'application/pdf',
          content: 'content2',
          size: 2048,
          isValidPdf: true
        }
      ];

      // Act & Assert - lança exceção conforme especificação
      await expect(pipeline.execute(attachments))
        .rejects
        .toThrow('Falha ao salvar attachment "falha-no-permission.pdf"');
    });

    it('deve implementar "nenhum attachment adicional DEVE ser processado após a falha"', async () => {
      const localStrategy = new MockLocalStorageStrategy('/storage/attachments');
      const pipeline = new AttachmentSavePipeline(localStrategy);
      
      const attachments: Attachment[] = [
        { filename: 'primeiro-sucesso.pdf', mimeType: 'application/pdf', content: '1', size: 1024, isValidPdf: true },
        { filename: 'segundo-no-permission.pdf', mimeType: 'application/pdf', content: '2', size: 1024, isValidPdf: true }, // Falha
        { filename: 'terceiro-nao-processado.pdf', mimeType: 'application/pdf', content: '3', size: 1024, isValidPdf: true },
        { filename: 'quarto-nao-processado.pdf', mimeType: 'application/pdf', content: '4', size: 1024, isValidPdf: true }
      ];

      try {
        await pipeline.execute(attachments);
        fail('Deveria ter lançado exceção');
      } catch (error) {
        // Assert - apenas o primeiro foi salvo
        const savedFiles = localStrategy.getSavedFiles();
        expect(savedFiles.size).toBe(1);
        expect(savedFiles.has('primeiro-sucesso.pdf')).toBe(true);
        expect(savedFiles.has('segundo-no-permission.pdf')).toBe(false);
        expect(savedFiles.has('terceiro-nao-processado.pdf')).toBe(false);
        expect(savedFiles.has('quarto-nao-processado.pdf')).toBe(false);
      }
    });
  });
});