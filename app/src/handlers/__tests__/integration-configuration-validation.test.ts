import { EmailHandler } from '../EmailHandler';
import { CliHandler } from '../cli';

/**
 * Testes de integração para validação de variáveis obrigatórias nos handlers
 * 
 * Baseado nos requisitos da spec save-email-attachments/spec.md:
 * - Requirement: Validar variáveis obrigatórias antes de processar
 * - Scenario: Variável ausente interrompe execução
 * - WHEN uma variável obrigatória de storage está ausente
 * - THEN o sistema DEVE lançar NotDownloadPathException
 * - AND DEVE interromper a pipeline antes de parse/validação de attachments
 */

describe('Integration Tests - Configuration Validation in Handlers', () => {
  
  const originalEnv = process.env;
  
  beforeEach(() => {
    // Reset das env vars antes de cada teste
    process.env = { ...originalEnv };
    delete process.env.ATTACHMENT_SAVE_DIR;
    delete process.env.ATTACHMENT_BUCKET;
    delete process.env.ATTACHMENT_PREFIX;
    delete process.env.MAX_ATTACHMENT_SIZE_MB;
  });
  
  afterAll(() => {
    process.env = originalEnv;
  });
  
  describe('EmailHandler', () => {
    
    describe('handle method', () => {
      
      test('deve retornar erro NotDownloadPathException quando variáveis obrigatórias estão ausentes', async () => {
        // WHEN uma variável obrigatória de storage está ausente
        const input = { mimeContent: 'dummy content' };
        
        // THEN o sistema DEVE lançar NotDownloadPathException
        const response = await EmailHandler.handle(input);
        
        expect(response.statusCode).toBe(400);
        
        const body = JSON.parse(response.body);
        expect(body.success).toBe(false);
        expect(body.error).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
        expect(body.error).toContain('Configuração de storage não definida');
        expect(body.details.type).toBe('NotDownloadPathException');
        expect(body.details.storageType).toBe('unknown');
      });
      
      test('deve continuar processamento quando ATTACHMENT_SAVE_DIR está configurada', async () => {
        // WHEN a configuração indica uso de filesystem local
        process.env.ATTACHMENT_SAVE_DIR = '/tmp/attachments';
        
        const input = { mimeContent: 'dummy content' };
        
        // Não deve falhar por configuração ausente
        // (pode falhar por outros motivos como conteúdo MIME inválido)
        const response = await EmailHandler.handle(input);
        
        // Se falhar, não deve ser por NotDownloadPathException
        if (!response.body.includes('"success":true')) {
          const body = JSON.parse(response.body);
          expect(body.details?.type).not.toBe('NotDownloadPathException');
        }
      });
      
      test('deve continuar processamento quando ATTACHMENT_BUCKET está configurada', async () => {
        // WHEN a configuração indica uso de S3
        process.env.ATTACHMENT_BUCKET = 'my-bucket';
        
        const input = { mimeContent: 'dummy content' };
        
        const response = await EmailHandler.handle(input);
        
        // Se falhar, não deve ser por NotDownloadPathException
        if (!response.body.includes('"success":true')) {
          const body = JSON.parse(response.body);
          expect(body.details?.type).not.toBe('NotDownloadPathException');
        }
      });
    });
    
    describe('process method', () => {
      
      test('deve retornar erro NotDownloadPathException quando variáveis obrigatórias estão ausentes', async () => {
        // WHEN uma variável obrigatória de storage está ausente
        const input = { mimeContent: 'dummy content' };
        
        // THEN o sistema DEVE lançar NotDownloadPathException
        const result = await EmailHandler.process(input);
        
        expect(result.success).toBe(false);
        expect(result.error).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
        expect(result.error).toContain('Configuração de storage não definida');
        
        const details = JSON.parse(result.details!);
        expect(details.type).toBe('NotDownloadPathException');
        expect(details.storageType).toBe('unknown');
      });
      
      test('deve continuar processamento quando storage está configurado', async () => {
        process.env.ATTACHMENT_SAVE_DIR = '/tmp/attachments';
        
        const input = { mimeContent: 'dummy content' };
        
        const result = await EmailHandler.process(input);
        
        // Se falhar, não deve ser por NotDownloadPathException
        if (!result.success && result.details) {
          // Verifica se details é JSON válido antes de tentar parsear
          try {
            const details = JSON.parse(result.details);
            expect(details.type).not.toBe('NotDownloadPathException');
          } catch {
            // Se não for JSON válido, então não é erro de configuração estruturado
            expect(result.error).not.toContain('Configuração de storage não definida');
          }
        }
      });
    });
  });
  
  describe('CliHandler', () => {
    
    describe('processFile method', () => {
      
      test('deve retornar erro NotDownloadPathException quando variáveis obrigatórias estão ausentes', async () => {
        // WHEN uma variável obrigatória de storage está ausente
        const result = await CliHandler.processFile('non-existent-file.eml');
        
        // THEN o sistema DEVE lançar NotDownloadPathException
        // AND DEVE interromper a pipeline antes de parse/validação de attachments
        expect(result.success).toBe(false);
        expect(result.error?.message).toBe('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
        expect(result.error?.details).toContain('Configuração de storage não definida');
        expect(result.error?.details).toContain('unknown:');
      });
      
      test('deve prosseguir para validação de arquivo quando storage está configurado', async () => {
        process.env.ATTACHMENT_SAVE_DIR = '/tmp/attachments';
        
        // WHEN a configuração indica uso de filesystem local
        const result = await CliHandler.processFile('non-existent-file.eml');
        
        // THEN o sistema DEVE usar o diretório definido em ATTACHMENT_SAVE_DIR
        // E deve falhar por arquivo não encontrado, não por configuração
        expect(result.success).toBe(false);
        expect(result.error?.message).toBe('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
        expect(result.error?.details).toContain('Arquivo não encontrado');
      });
    });
    
    describe('main method', () => {
      
      // Mock console e process.exit para testes
      const mockConsoleError = jest.spyOn(console, 'error').mockImplementation();
      const mockProcessExit = jest.spyOn(process, 'exit').mockImplementation();
      
      beforeEach(() => {
        mockConsoleError.mockClear();
        mockProcessExit.mockClear();
      });
      
      afterAll(() => {
        mockConsoleError.mockRestore();
        mockProcessExit.mockRestore();
      });
      
      test('deve terminar processo quando variáveis obrigatórias estão ausentes', async () => {
        // WHEN uma variável obrigatória de storage está ausente
        try {
          await CliHandler.main(['file.eml']);
        } catch (error) {
          // Espera-se que lance NotDownloadPathException antes de chegar no exit
          expect(error).toBeInstanceOf(Error);
        }
        
        // THEN o sistema DEVE lançar NotDownloadPathException
        // AND DEVE interromper a pipeline antes de parse/validação de attachments
        expect(mockConsoleError).toHaveBeenCalledWith('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
        expect(mockConsoleError).toHaveBeenCalledWith(expect.stringContaining('Configuração de storage não definida'));
        expect(mockProcessExit).toHaveBeenCalledWith(1);
      });
      
      test('deve prosseguir para validação de argumentos quando storage está configurado', async () => {
        process.env.ATTACHMENT_SAVE_DIR = '/tmp/attachments';
        
        // WHEN a configuração indica uso de filesystem local
        await CliHandler.main([]);
        
        // THEN deve prosseguir e falhar por argumentos inválidos, não por configuração
        expect(mockConsoleError).toHaveBeenCalledWith('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
        expect(mockConsoleError).toHaveBeenCalledWith('Uso: node scripts/invoke.js <caminho-arquivo-mime>');
        expect(mockProcessExit).toHaveBeenCalledWith(1);
      });
    });
  });
  
  describe('Cenários específicos da spec', () => {
    
    test('Scenario: Strategy Local - deve falhar quando ATTACHMENT_SAVE_DIR ausente', async () => {
      // WHEN a configuração indica uso de filesystem local
      // AND ATTACHMENT_SAVE_DIR não está definida
      
      const input = { filePath: 'test.eml' };
      const result = await EmailHandler.process(input);
      
      // THEN DEVE lançar exceção NotDownloadPathException
      expect(result.success).toBe(false);
      expect(result.error).toContain('Configuração de storage não definida');
      
      const details = JSON.parse(result.details!);
      expect(details.storageType).toBe('unknown');
    });
    
    test('Scenario: Strategy S3 - deve falhar quando ATTACHMENT_BUCKET ausente', async () => {
      // WHEN a configuração indica uso de S3
      // AND ATTACHMENT_BUCKET não está definida
      
      const input = { mimeContent: 'test content' };
      const result = await EmailHandler.process(input);
      
      // THEN DEVE lançar exceção NotDownloadPathException
      expect(result.success).toBe(false);
      expect(result.error).toContain('Configuração de storage não definida');
      
      const details = JSON.parse(result.details!);
      expect(details.storageType).toBe('unknown');
    });
  });
});