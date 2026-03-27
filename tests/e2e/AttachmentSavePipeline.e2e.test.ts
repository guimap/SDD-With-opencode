import { AttachmentSavePipeline } from '../../app/src/services/AttachmentSavePipeline';
import { IAttachmentStorageStrategy } from '../../app/src/interfaces/IAttachmentStorageStrategy';
import { Attachment } from '../../app/src/models/Attachment';
import { NotDownloadPathException } from '../../app/src/models/exceptions/NotDownloadPathException';

/**
 * Testes End-to-End do Pipeline de Salvamento de Attachments
 * 
 * Simula cenários reais completos conforme especificações:
 * 1. Sistema DEVE persistir fisicamente cada attachment PDF válido
 * 2. Sistema DEVE interromper processamento caso não consiga salvar 
 * 3. Sobrescrita permitida (local overwrite, S3 versionamento)
 */

// Simulador de EmailProcessorService para testes E2E
class EmailProcessorSimulator {
  constructor(private savePipeline: AttachmentSavePipeline) {}

  async processEmail(emailMimeContent: string): Promise<{
    attachments: Attachment[];
    saveResults: any[];
    interrupted: boolean;
    error?: string;
  }> {
    // Simula parse e validação de email MIME
    const attachments = this.parseEmailAttachments(emailMimeContent);
    
    // Simula validação PDF 
    const validatedAttachments = this.validatePdfAttachments(attachments);
    
    try {
      // Executa pipeline de salvamento
      const saveResults = await this.savePipeline.execute(validatedAttachments);
      
      return {
        attachments: validatedAttachments,
        saveResults,
        interrupted: false
      };
    } catch (error) {
      return {
        attachments: validatedAttachments,
        saveResults: [],
        interrupted: true,
        error: error instanceof Error ? error.message : String(error)
      };
    }
  }

  private parseEmailAttachments(mimeContent: string): Attachment[] {
    // Mock do parse de email MIME
    const attachments: Attachment[] = [];
    
    if (mimeContent.includes('attachment1')) {
      attachments.push({
        filename: 'contrato-cliente-abc.pdf',
        mimeType: 'application/pdf',
        content: '%PDF-1.4\n%âãÏÓ\ncontrato content...',
        size: 524288,
        isValidPdf: false // Será validado depois
      });
    }

    if (mimeContent.includes('attachment2')) {
      attachments.push({
        filename: 'nota-fiscal-123.pdf',
        mimeType: 'application/pdf',
        content: '%PDF-1.6\nnota fiscal content...',
        size: 1048576,
        isValidPdf: false // Será validado depois
      });
    }

    if (mimeContent.includes('attachment3')) {
      attachments.push({
        filename: 'corrupted-file.pdf',
        mimeType: 'application/pdf',
        content: 'not-pdf-content',
        size: 256,
        isValidPdf: false // Será validado depois
      });
    }

    if (mimeContent.includes('txtfile')) {
      attachments.push({
        filename: 'readme.txt',
        mimeType: 'text/plain',
        content: 'text content',
        size: 128,
        isValidPdf: false
      });
    }

    return attachments;
  }

  private validatePdfAttachments(attachments: Attachment[]): Attachment[] {
    // Mock da validação PDF
    return attachments.map(attachment => {
      if (attachment.mimeType === 'application/pdf') {
        // Valida assinatura PDF
        const hasPdfSignature = attachment.content.startsWith('%PDF-');
        const isValidSize = attachment.size <= 10 * 1024 * 1024; // 10MB limit
        
        attachment.isValidPdf = hasPdfSignature && isValidSize;
        attachment.validationDetails = {
          hasPdfSignature,
          mimeTypeValidated: attachment.mimeType === 'application/pdf',
          contentValidated: hasPdfSignature,
          messages: hasPdfSignature 
            ? ['PDF válido encontrado']
            : ['Assinatura PDF não encontrada']
        };
      }
      
      return attachment;
    });
  }
}

// Storage strategies realistas para testes E2E
class RealisticLocalStorageStrategy implements IAttachmentStorageStrategy {
  private baseDir: string | null;
  private savedFiles: string[] = [];

  constructor(baseDir: string | null) {
    this.baseDir = baseDir;
  }

  validateConfiguration(): boolean {
    if (!this.baseDir) {
      throw new NotDownloadPathException('ATTACHMENT_SAVE_DIR está vazio ou não configurado');
    }
    return true;
  }

  async save(_content: string, filename: string, _overwrite: boolean = true): Promise<string> {
    // Simula sanitização de filename real
    const sanitizedFilename = this.sanitizeFilename(filename);
    
    // Simula verificação de espaço em disco
    if (_content.length > 1000000) { // > 1MB
      throw new Error('Espaço insuficiente no disco para salvar arquivo');
    }

    // Simula falhas específicas baseadas no nome do arquivo
    if (filename.includes('fail-io')) {
      throw new Error('Falha temporária de I/O - tente novamente');
    }

    const fullPath = `${this.baseDir}/${sanitizedFilename}`;
    this.savedFiles.push(sanitizedFilename);
    
    return fullPath;
  }

  private sanitizeFilename(filename: string): string {
    // Remove path traversal e caracteres perigosos
    return filename
      .replace(/[<>:"/\\|?*]/g, '_')
      .replace(/\.\./g, '_')
      .substring(0, 255);
  }

  getSavedFiles(): string[] {
    return [...this.savedFiles];
  }

  reset(): void {
    this.savedFiles = [];
  }
}

class RealisticS3StorageStrategy implements IAttachmentStorageStrategy {
  private bucket: string | null;
  private prefix: string;
  private savedObjects: string[] = [];

  constructor(bucket: string | null, prefix: string = '') {
    this.bucket = bucket;
    this.prefix = prefix;
  }

  validateConfiguration(): boolean {
    if (!this.bucket) {
      throw new NotDownloadPathException('ATTACHMENT_BUCKET não configurado para S3');
    }
    return true;
  }

  async save(_content: string, filename: string, _overwrite: boolean = true): Promise<string> {
    // S3 sempre permite overwrite (versionamento)
    
    // Simula falhas de rede AWS
    if (filename.includes('network-fail')) {
      throw new Error('Unable to connect to AWS S3 - network timeout');
    }

    // Simula falhas de credenciais
    if (filename.includes('access-denied')) {
      throw new Error('AWS S3 Access Denied - check credentials and permissions');
    }

    const s3Key = this.prefix ? `${this.prefix}${filename}` : filename;
    this.savedObjects.push(s3Key);
    
    return `s3://${this.bucket}/${s3Key}`;
  }

  getSavedObjects(): string[] {
    return [...this.savedObjects];
  }

  reset(): void {
    this.savedObjects = [];
  }
}

describe('Pipeline de Salvamento - Testes End-to-End', () => {

  describe('Cenário E2E: Processamento Completo de Email com Múltiplos Attachments', () => {
    
    it('deve processar email com PDFs válidos e salvá-los com sucesso', async () => {
      // Arrange - Storage local configurado
      const localStorage = new RealisticLocalStorageStrategy('/var/email-attachments');
      const pipeline = new AttachmentSavePipeline(localStorage);
      const emailProcessor = new EmailProcessorSimulator(pipeline);

      // Email MIME simulado com 2 attachments PDF válidos
      const emailMime = `
From: cliente@empresa.com
To: vendas@nossa-empresa.com
Subject: Contratos para assinatura

attachment1
attachment2
      `.trim();

      // Act
      const result = await emailProcessor.processEmail(emailMime);

      // Assert
      expect(result.interrupted).toBe(false);
      expect(result.attachments).toHaveLength(2);
      expect(result.saveResults).toHaveLength(2);

      // Verifica que apenas PDFs válidos foram salvos
      const savedFiles = localStorage.getSavedFiles();
      expect(savedFiles).toContain('contrato-cliente-abc.pdf');
      expect(savedFiles).toContain('nota-fiscal-123.pdf');

      // Verifica resultados do salvamento
      expect(result.saveResults[0].success).toBe(true);
      expect(result.saveResults[0].savedPath).toBe('/var/email-attachments/contrato-cliente-abc.pdf');
      expect(result.saveResults[1].success).toBe(true);
      expect(result.saveResults[1].savedPath).toBe('/var/email-attachments/nota-fiscal-123.pdf');
    });

    it('deve processar email com mix de attachments válidos e inválidos', async () => {
      // Arrange
      const localStorage = new RealisticLocalStorageStrategy('/storage/attachments');
      const pipeline = new AttachmentSavePipeline(localStorage);
      const emailProcessor = new EmailProcessorSimulator(pipeline);

      // Email com PDF válido, PDF inválido e arquivo texto
      const emailMime = `
From: mixed@test.com
Subject: Mix de arquivos

attachment1
attachment3
txtfile
      `.trim();

      // Act
      const result = await emailProcessor.processEmail(emailMime);

      // Assert - apenas PDF válido deve ser salvo
      expect(result.interrupted).toBe(false);
      expect(result.attachments).toHaveLength(3);
      expect(result.saveResults).toHaveLength(1); // Só o PDF válido

      const savedFiles = localStorage.getSavedFiles();
      expect(savedFiles).toHaveLength(1);
      expect(savedFiles).toContain('contrato-cliente-abc.pdf');

      // PDF corrompido e arquivo texto não devem ser salvos
      expect(savedFiles).not.toContain('corrupted-file.pdf');
      expect(savedFiles).not.toContain('readme.txt');
    });
  });

  describe('Cenário E2E: Interrupção por Falha de Configuração', () => {

    it('deve interromper processamento quando storage local não configurado', async () => {
      // Arrange - Storage sem diretório configurado
      const invalidStorage = new RealisticLocalStorageStrategy(null);
      const pipeline = new AttachmentSavePipeline(invalidStorage);
      const emailProcessor = new EmailProcessorSimulator(pipeline);

      const emailMime = 'attachment1';

      // Act
      const result = await emailProcessor.processEmail(emailMime);

      // Assert - interrupção antes de processar qualquer attachment
      expect(result.interrupted).toBe(true);
      expect(result.error).toContain('ATTACHMENT_SAVE_DIR está vazio ou não configurado');
      expect(result.saveResults).toHaveLength(0);
    });

    it('deve interromper processamento quando S3 bucket não configurado', async () => {
      // Arrange - S3 sem bucket
      const invalidS3 = new RealisticS3StorageStrategy(null);
      const pipeline = new AttachmentSavePipeline(invalidS3);
      const emailProcessor = new EmailProcessorSimulator(pipeline);

      const emailMime = 'attachment1 attachment2';

      // Act
      const result = await emailProcessor.processEmail(emailMime);

      // Assert
      expect(result.interrupted).toBe(true);
      expect(result.error).toContain('ATTACHMENT_BUCKET não configurado para S3');
    });
  });

  describe('Cenário E2E: Interrupção por Falha de Salvamento', () => {

    it('deve interromper processamento na primeira falha de salvamento', async () => {
      // Arrange - Storage que falha em arquivos grandes
      const localStorage = new RealisticLocalStorageStrategy('/tmp/limited-space');
      const pipeline = new AttachmentSavePipeline(localStorage);
      
      // Simula attachment que será muito grande para salvar
      const largeAttachment: Attachment = {
        filename: 'arquivo-muito-grande.pdf',
        mimeType: 'application/pdf',
        content: 'x'.repeat(2000000), // 2MB+ de conteúdo
        size: 2000000,
        isValidPdf: true,
        validationDetails: {
          hasPdfSignature: true,
          mimeTypeValidated: true,
          contentValidated: true,
          messages: []
        }
      };

      // Act & Assert
      await expect(pipeline.execute([largeAttachment]))
        .rejects
        .toThrow('Falha ao salvar attachment "arquivo-muito-grande.pdf": Espaço insuficiente no disco para salvar arquivo');
    });

    it('deve interromper processamento em falha de rede S3', async () => {
      // Arrange
      const s3Storage = new RealisticS3StorageStrategy('test-bucket', 'emails/');
      const pipeline = new AttachmentSavePipeline(s3Storage);

      const networkFailAttachment: Attachment = {
        filename: 'documento-network-fail.pdf',
        mimeType: 'application/pdf',
        content: 'pdf content',
        size: 1024,
        isValidPdf: true
      };

      // Act & Assert
      await expect(pipeline.execute([networkFailAttachment]))
        .rejects
        .toThrow('Falha ao salvar attachment "documento-network-fail.pdf": Unable to connect to AWS S3 - network timeout');
    });

    it('deve interromper após primeira falha sem processar attachments subsequentes', async () => {
      // Arrange
      const s3Storage = new RealisticS3StorageStrategy('test-bucket');
      const pipeline = new AttachmentSavePipeline(s3Storage);

      const attachments: Attachment[] = [
        {
          filename: 'primeiro-sucesso.pdf',
          mimeType: 'application/pdf',
          content: 'content1',
          size: 1024,
          isValidPdf: true
        },
        {
          filename: 'segundo-access-denied.pdf', // Falha
          mimeType: 'application/pdf', 
          content: 'content2',
          size: 2048,
          isValidPdf: true
        },
        {
          filename: 'terceiro-nunca-processado.pdf',
          mimeType: 'application/pdf',
          content: 'content3',
          size: 512,
          isValidPdf: true
        }
      ];

      try {
        await pipeline.execute(attachments);
        fail('Deveria ter falhado');
      } catch (error) {
        // Assert - apenas primeiro foi salvo
        const savedObjects = s3Storage.getSavedObjects();
        expect(savedObjects).toContain('primeiro-sucesso.pdf');
        expect(savedObjects).not.toContain('segundo-access-denied.pdf');
        expect(savedObjects).not.toContain('terceiro-nunca-processado.pdf');
        
        expect(String(error)).toContain('AWS S3 Access Denied');
      }
    });
  });

  describe('Cenário E2E: Overwrite e Versionamento', () => {

    it('deve permitir overwrite no filesystem local', async () => {
      // Arrange
      const localStorage = new RealisticLocalStorageStrategy('/storage/overwrite-test');
      const pipeline = new AttachmentSavePipeline(localStorage);

      const originalAttachment: Attachment = {
        filename: 'documento-atualizavel.pdf',
        mimeType: 'application/pdf',
        content: 'versao-original-content',
        size: 1024,
        isValidPdf: true
      };

      // Primeira execução
      await pipeline.execute([originalAttachment]);
      expect(localStorage.getSavedFiles()).toContain('documento-atualizavel.pdf');

      // Segunda execução com mesmo nome (overwrite)
      const updatedAttachment: Attachment = {
        ...originalAttachment,
        content: 'versao-atualizada-content',
        size: 1536
      };

      // Act
      const results = await pipeline.execute([updatedAttachment]);

      // Assert - overwrite bem-sucedido
      expect(results[0].success).toBe(true);
      expect(results[0].savedPath).toBe('/storage/overwrite-test/documento-atualizavel.pdf');
    });

    it('deve usar versionamento S3 para overwrite', async () => {
      // Arrange
      const s3Storage = new RealisticS3StorageStrategy('versioned-bucket', 'docs/');
      const pipeline = new AttachmentSavePipeline(s3Storage);

      const attachment: Attachment = {
        filename: 'contrato-versionado.pdf',
        mimeType: 'application/pdf',
        content: 'v1-content',
        size: 1024,
        isValidPdf: true
      };

      // Múltiplas execuções (simulando versionamento S3)
      await pipeline.execute([attachment]);
      
      const v2Attachment = { ...attachment, content: 'v2-content' };
      const results = await pipeline.execute([v2Attachment]);

      // Assert - S3 permite versionamento automático
      expect(results[0].success).toBe(true);
      expect(results[0].savedPath).toBe('s3://versioned-bucket/docs/contrato-versionado.pdf');
      
      // Mesmo objeto pode ser salvo múltiplas vezes
      const savedObjects = s3Storage.getSavedObjects();
      expect(savedObjects.filter(obj => obj.includes('contrato-versionado.pdf'))).toHaveLength(2);
    });
  });

  describe('Cenário E2E: Validação da Especificação Completa', () => {

    it('deve implementar completamente: "sistema DEVE persistir fisicamente cada attachment PDF válido"', async () => {
      const localStorage = new RealisticLocalStorageStrategy('/production/attachments');
      const pipeline = new AttachmentSavePipeline(localStorage);

      // Email real com múltiplos PDFs 
      const realWorldAttachments: Attachment[] = [
        {
          filename: 'contrato-fornecedor-xyz-v2.pdf',
          mimeType: 'application/pdf',
          content: '%PDF-1.4\n%âãÏÓ\nreal contract content...',
          size: 2097152, // 2MB
          isValidPdf: true,
          validationDetails: {
            hasPdfSignature: true,
            mimeTypeValidated: true,
            contentValidated: true,
            messages: ['Assinatura %PDF- válida', 'Tamanho: 2MB dentro do limite']
          }
        },
        {
          filename: 'anexo-documentacao-tecnica.pdf', 
          mimeType: 'application/pdf',
          content: '%PDF-1.7\ntechnical docs content...',
          size: 5242880, // 5MB
          isValidPdf: true,
          validationDetails: {
            hasPdfSignature: true,
            mimeTypeValidated: true,
            contentValidated: true,
            messages: ['PDF versão 1.7 válido']
          }
        }
      ];

      // Act
      const results = await pipeline.execute(realWorldAttachments);

      // Assert - DEVE persistir fisicamente cada PDF válido
      expect(results).toHaveLength(2);
      expect(results.every(r => r.success)).toBe(true);
      
      const savedFiles = localStorage.getSavedFiles();
      expect(savedFiles).toContain('contrato-fornecedor-xyz-v2.pdf');
      expect(savedFiles).toContain('anexo-documentacao-tecnica.pdf');

      // Verifica persistência física (caminhos)
      expect(results[0].savedPath).toBe('/production/attachments/contrato-fornecedor-xyz-v2.pdf');
      expect(results[1].savedPath).toBe('/production/attachments/anexo-documentacao-tecnica.pdf');
    });

    it('deve implementar completamente: "deve interromper processamento caso não consiga salvar"', async () => {
      const failingStorage = new RealisticS3StorageStrategy('production-bucket');
      const pipeline = new AttachmentSavePipeline(failingStorage);

      const attachments: Attachment[] = [
        {
          filename: 'documento-salvo.pdf',
          mimeType: 'application/pdf',
          content: 'content1',
          size: 1024,
          isValidPdf: true
        },
        {
          filename: 'documento-network-fail.pdf', // Vai falhar
          mimeType: 'application/pdf',
          content: 'content2',
          size: 2048, 
          isValidPdf: true
        },
        {
          filename: 'documento-nao-processado.pdf', // Não deve ser processado
          mimeType: 'application/pdf',
          content: 'content3',
          size: 512,
          isValidPdf: true
        }
      ];

      // Act & Assert - DEVE interromper caso não consiga salvar
      let interruptionConfirmed = false;
      try {
        await pipeline.execute(attachments);
      } catch (error) {
        interruptionConfirmed = true;
        expect(String(error)).toContain('Unable to connect to AWS S3');
      }

      expect(interruptionConfirmed).toBe(true);

      // Verifica que processamento foi interrompido
      const savedObjects = failingStorage.getSavedObjects();
      expect(savedObjects).toContain('documento-salvo.pdf'); // Primeiro salvo
      expect(savedObjects).not.toContain('documento-network-fail.pdf'); // Falhou
      expect(savedObjects).not.toContain('documento-nao-processado.pdf'); // Não processado
    });
  });
});