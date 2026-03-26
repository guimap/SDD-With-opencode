/**
 * Testes de integração end-to-end para o pipeline completo
 * 
 * Testa o fluxo completo desde a validação de configuração até o salvamento
 * de attachments, cobrindo os três cenários principais:
 * 1. Env ausente (NotDownloadPathException)
 * 2. PDF válido salvo com sucesso  
 * 3. PDF inválido que interrompe processamento
 */

import { EmailHandler } from '../../app/src/handlers/EmailHandler';
import { CliHandler } from '../../app/src/handlers/cli';
import { ConfigService } from '../../app/src/services/ConfigService';
import { NotDownloadPathException } from '../../app/src/exceptions/NotDownloadPathException';
import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';

describe('End-to-End Integration Tests - Save Attachment Pipeline', () => {
  let tempDir: string;
  let validPdfFile: string;
  let invalidPdfFile: string;

  beforeAll(() => {
    // Cria ambiente de teste isolado
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'e2e-integration-'));
    
    // Cria arquivos de teste
    validPdfFile = path.join(tempDir, 'valid-email.mime');
    invalidPdfFile = path.join(tempDir, 'invalid-email.mime');
    
    fs.writeFileSync(validPdfFile, createValidEmailWithPdf());
    fs.writeFileSync(invalidPdfFile, createInvalidEmailWithPdf());
  });

  afterAll(() => {
    // Limpa ambiente de teste
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  describe('Configuration Validation Scenarios', () => {
    let originalEnv: NodeJS.ProcessEnv;

    beforeEach(() => {
      originalEnv = { ...process.env };
      // Limpa todas as variáveis de storage
      delete process.env.ATTACHMENT_SAVE_DIR;
      delete process.env.ATTACHMENT_BUCKET;
      delete process.env.ATTACHMENT_PREFIX;
      delete process.env.STORAGE_TYPE;
    });

    afterEach(() => {
      process.env = originalEnv;
    });

    it('should validate storage config early in both Lambda and CLI', async () => {
      // Given: Nenhuma configuração de storage
      
      // When/Then: ConfigService deve detectar ausência
      expect(() => {
        ConfigService.validateEarlyStorageConfig();
      }).toThrow(NotDownloadPathException);

      // When/Then: Lambda handler deve retornar erro 400  
      const lambdaResult = await EmailHandler.handle({
        mimeContent: fs.readFileSync(validPdfFile, 'utf-8')
      });
      expect(lambdaResult.statusCode).toBe(400);

      // When/Then: CLI handler deve retornar erro
      const cliResult = await CliHandler.processFile(validPdfFile);
      expect(cliResult.success).toBe(false);
    });

    it('should distinguish between local and S3 missing configs', async () => {
      // Local storage missing
      process.env.STORAGE_TYPE = 'local';
      expect(() => {
        ConfigService.validateEarlyStorageConfig();
      }).toThrow(expect.objectContaining({
        missingVariable: 'ATTACHMENT_SAVE_DIR',
        storageType: 'local'
      }));

      // S3 storage missing
      process.env.STORAGE_TYPE = 's3';
      expect(() => {
        ConfigService.validateEarlyStorageConfig();
      }).toThrow(expect.objectContaining({
        missingVariable: 'ATTACHMENT_BUCKET',
        storageType: 's3'
      }));
    });
  });

  describe('Valid PDF Processing Pipeline', () => {
    let attachmentDir: string;

    beforeEach(() => {
      // Configura ambiente válido para local storage
      attachmentDir = path.join(tempDir, 'attachments');
      fs.mkdirSync(attachmentDir, { recursive: true });
      
      process.env.ATTACHMENT_SAVE_DIR = attachmentDir;
      process.env.MAX_ATTACHMENT_SIZE_MB = '10';
    });

    afterEach(() => {
      delete process.env.ATTACHMENT_SAVE_DIR;
      delete process.env.MAX_ATTACHMENT_SIZE_MB;
    });

    it('should complete full pipeline: validate -> parse -> validate PDF -> save', async () => {
      // Given: Email com PDF válido e configuração correta
      const mimeContent = fs.readFileSync(validPdfFile, 'utf-8');

      // When: Processa via Lambda
      const lambdaResult = await EmailHandler.handle({ mimeContent });

      // Then: Pipeline completo deve ser executado com sucesso
      expect(lambdaResult.statusCode).toBe(200);
      
      const result = JSON.parse(lambdaResult.body);
      expect(result.success).toBe(true);
      expect(result.email).toBeDefined();
      expect(result.email.attachments).toHaveLength(1);
      
      const attachment = result.email.attachments[0];
      expect(attachment.filename).toBe('document.pdf');
      expect(attachment.isValidPdf).toBe(true);
      expect(attachment.size).toBeGreaterThan(0);
      
      // Verifica que PDF foi processado pela validação
      expect(attachment.validationDetails).toBeDefined();
      expect(attachment.validationDetails.hasPdfSignature).toBe(true);
    });

    it('should work consistently across Lambda and CLI', async () => {
      // Given: Mesmo email e configuração
      const mimeContent = fs.readFileSync(validPdfFile, 'utf-8');

      // When: Processa via ambos handlers
      const lambdaResult = await EmailHandler.handle({ mimeContent });
      const cliResult = await CliHandler.processFile(validPdfFile);

      // Then: Resultados devem ser consistentes
      expect(lambdaResult.statusCode).toBe(200);
      expect(cliResult.success).toBe(true);

      const lambdaEmail = JSON.parse(lambdaResult.body).email;
      const cliEmail = cliResult.email;

      expect(lambdaEmail.attachments[0].filename).toBe(cliEmail!.attachments[0].filename);
      expect(lambdaEmail.attachments[0].isValidPdf).toBe(cliEmail!.attachments[0].isValidPdf);
      expect(lambdaEmail.attachments[0].size).toBe(cliEmail!.attachments[0].size);
    });

    it('should handle S3 configuration correctly', async () => {
      // Given: Configuração S3
      delete process.env.ATTACHMENT_SAVE_DIR;
      process.env.ATTACHMENT_BUCKET = 'test-bucket';
      process.env.ATTACHMENT_PREFIX = 'emails/attachments';

      // When: Valida configuração
      const config = ConfigService.validateStorageConfig();

      // Then: Deve configurar S3 corretamente
      expect(config.type).toBe('s3');
      expect(config.s3?.bucket).toBe('test-bucket');
      expect(config.s3?.prefix).toBe('emails/attachments');

      // Cleanup
      delete process.env.ATTACHMENT_BUCKET;
      delete process.env.ATTACHMENT_PREFIX;
    });
  });

  describe('Invalid PDF Interruption Pipeline', () => {
    beforeEach(() => {
      // Configura ambiente válido
      const attachmentDir = path.join(tempDir, 'attachments');
      fs.mkdirSync(attachmentDir, { recursive: true });
      
      process.env.ATTACHMENT_SAVE_DIR = attachmentDir;
      process.env.MAX_ATTACHMENT_SIZE_MB = '10';
    });

    afterEach(() => {
      delete process.env.ATTACHMENT_SAVE_DIR;
      delete process.env.MAX_ATTACHMENT_SIZE_MB;
    });

    it('should interrupt pipeline when PDF validation fails', async () => {
      // Given: Email com PDF inválido
      const mimeContent = fs.readFileSync(invalidPdfFile, 'utf-8');

      // When: Processa via Lambda
      const lambdaResult = await EmailHandler.handle({ mimeContent });

      // Then: Pipeline deve ser interrompido
      expect(lambdaResult.statusCode).toBe(400);
      
      const result = JSON.parse(lambdaResult.body);
      expect(result.success).toBe(false);
      expect(result.error).toMatch(/Erro XPTO ocorrido, DEVEMOS lidar com exceção/);
    });

    it('should interrupt pipeline when size limit exceeded', async () => {
      // Given: Limite muito baixo
      process.env.MAX_ATTACHMENT_SIZE_MB = '0.001'; // 1KB
      const mimeContent = fs.readFileSync(validPdfFile, 'utf-8');

      // When: Processa email
      const lambdaResult = await EmailHandler.handle({ mimeContent });

      // Then: Deve interromper por tamanho
      expect(lambdaResult.statusCode).toBe(400);
      
      const result = JSON.parse(lambdaResult.body);
      expect(result.success).toBe(false);
      expect(result.error).toContain('excede limite');
    });

    it('should handle malformed MIME gracefully', async () => {
      // Given: MIME malformado
      const malformedMime = 'This is not a valid MIME message';

      // When: Processa via ambos handlers
      const lambdaResult = await EmailHandler.handle({ mimeContent: malformedMime });
      
      const malformedFile = path.join(tempDir, 'malformed.mime');
      fs.writeFileSync(malformedFile, malformedMime);
      const cliResult = await CliHandler.processFile(malformedFile);

      // Then: Ambos devem falhar graciosamente
      expect(lambdaResult.statusCode).toBe(400);
      expect(cliResult.success).toBe(false);
      
      const lambdaError = JSON.parse(lambdaResult.body).error;
      expect(lambdaError).toMatch(/Erro XPTO ocorrido, DEVEMOS lidar com exceção/);
      expect(cliResult.error?.message).toMatch(/Erro XPTO ocorrido, DEVEMOS lidar com exceção/);
    });
  });

  describe('Error Handling Consistency', () => {
    it('should use consistent error message format', () => {
      // Given: Diferentes tipos de erro

      // NotDownloadPathException
      const configError = NotDownloadPathException.forLocalStorage();
      expect(configError.message).toContain('ATTACHMENT_SAVE_DIR');
      expect(configError.name).toBe('NotDownloadPathException');

      // S3 config error
      const s3Error = NotDownloadPathException.forS3Storage();
      expect(s3Error.message).toContain('ATTACHMENT_BUCKET');
      expect(s3Error.storageType).toBe('s3');
    });

    it('should propagate NotDownloadPathException correctly in both handlers', async () => {
      // Given: Configuração ausente
      const originalEnv = { ...process.env };
      delete process.env.ATTACHMENT_SAVE_DIR;
      delete process.env.ATTACHMENT_BUCKET;

      try {
        const mimeContent = createValidEmailWithPdf();

        // When: Processa via Lambda
        const lambdaResult = await EmailHandler.handle({ mimeContent });
        expect(lambdaResult.statusCode).toBe(400);
        
        const lambdaError = JSON.parse(lambdaResult.body);
        expect(lambdaError.error).toContain('Configuração de storage não definida');

        // When: Processa via CLI
        const testFile = path.join(tempDir, 'test-config-error.mime');
        fs.writeFileSync(testFile, mimeContent);
        const cliResult = await CliHandler.processFile(testFile);
        
        expect(cliResult.success).toBe(false);
        expect(cliResult.error?.details).toContain('Configuração de storage ausente');
      } finally {
        // Restaura ambiente
        process.env = originalEnv;
      }
    });
  });

  describe('Performance and Resource Management', () => {
    beforeEach(() => {
      const attachmentDir = path.join(tempDir, 'attachments');
      fs.mkdirSync(attachmentDir, { recursive: true });
      
      process.env.ATTACHMENT_SAVE_DIR = attachmentDir;
      process.env.MAX_ATTACHMENT_SIZE_MB = '10';
    });

    afterEach(() => {
      delete process.env.ATTACHMENT_SAVE_DIR;
      delete process.env.MAX_ATTACHMENT_SIZE_MB;
    });

    it('should track processing time in results', async () => {
      // Given: Email válido
      const mimeContent = createValidEmailWithPdf();

      // When: Processa
      const lambdaResult = await EmailHandler.handle({ mimeContent });

      // Then: Deve incluir métricas de tempo
      const result = JSON.parse(lambdaResult.body);
      expect(result.processingTime).toBeDefined();
      expect(result.processingTime).toBeGreaterThanOrEqual(0);
      expect(result.processingTime).toBeLessThan(5000); // Não deve demorar mais de 5s
    });

    it('should handle concurrent processing correctly', async () => {
      // Given: Múltiplas requisições simultâneas
      const mimeContent = createValidEmailWithPdf();
      const promises = Array(5).fill(null).map(() => 
        EmailHandler.handle({ mimeContent })
      );

      // When: Processa simultaneamente
      const results = await Promise.all(promises);

      // Then: Todos devem ter sucesso
      results.forEach(result => {
        expect(result.statusCode).toBe(200);
        const parsed = JSON.parse(result.body);
        expect(parsed.success).toBe(true);
      });
    });
  });
});

/**
 * Cria email válido com PDF para testes
 */
function createValidEmailWithPdf(): string {
  // Cria conteúdo PDF mínimo mas válido
  const pdfContent = Buffer.from(
    '%PDF-1.4\n' +
    '1 0 obj << /Type /Catalog /Pages 2 0 R >> endobj\n' +
    '2 0 obj << /Type /Pages /Kids [3 0 R] /Count 1 >> endobj\n' +
    '3 0 obj << /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >> endobj\n' +
    'xref\n' +
    '0 4\n' +
    '0000000000 65535 f \n' +
    '0000000009 00000 n \n' +
    '0000000056 00000 n \n' +
    '0000000111 00000 n \n' +
    'trailer << /Size 4 /Root 1 0 R >>\n' +
    'startxref\n' +
    '190\n' +
    '%%EOF'
  ).toString('base64');

  return `From: sender@example.com
To: recipient@example.com  
Subject: Email with Valid PDF
Date: Mon, 25 Mar 2026 02:00:00 +0000
MIME-Version: 1.0
Content-Type: multipart/mixed; boundary="boundary123"

--boundary123
Content-Type: text/plain

Hello, please find the valid PDF document attached.

Best regards

--boundary123
Content-Type: application/pdf; name="document.pdf"
Content-Disposition: attachment; filename="document.pdf"
Content-Transfer-Encoding: base64

${pdfContent}
--boundary123--`;
}

/**
 * Cria email com PDF inválido para testes
 */
function createInvalidEmailWithPdf(): string {
  const invalidContent = Buffer.from('This is definitely not a PDF file content').toString('base64');

  return `From: sender@example.com
To: recipient@example.com
Subject: Email with Invalid PDF
Date: Mon, 25 Mar 2026 02:00:00 +0000  
MIME-Version: 1.0
Content-Type: multipart/mixed; boundary="boundary456"

--boundary456
Content-Type: text/plain

Hello, this attachment is corrupted and not a real PDF.

--boundary456
Content-Type: application/pdf; name="invalid.pdf"
Content-Disposition: attachment; filename="invalid.pdf"
Content-Transfer-Encoding: base64

${invalidContent}
--boundary456--`;
}