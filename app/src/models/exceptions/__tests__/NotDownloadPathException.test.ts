import { NotDownloadPathException } from '../NotDownloadPathException';

/**
 * Testes unitários para NotDownloadPathException
 * 
 * Baseado nos requisitos da spec save-email-attachments/spec.md:
 * - Scenario: Variável ausente interrompe execução
 * - WHEN uma variável obrigatória de storage está ausente
 * - THEN o sistema DEVE lançar NotDownloadPathException
 */

describe('NotDownloadPathException', () => {
  
  describe('Constructor básico', () => {
    test('deve criar exceção com mensagem padrão', () => {
      const error = new NotDownloadPathException('Teste de mensagem');
      
      expect(error).toBeInstanceOf(Error);
      expect(error).toBeInstanceOf(NotDownloadPathException);
      expect(error.name).toBe('NotDownloadPathException');
      expect(error.message).toBe('Teste de mensagem');
      expect(error.storageType).toBe('unknown');
      expect(error.missingVariable).toBe('');
    });
    
    test('deve criar exceção com todos os parâmetros', () => {
      const error = new NotDownloadPathException(
        'Variável ausente',
        'local',
        'ATTACHMENT_SAVE_DIR'
      );
      
      expect(error.message).toBe('Variável ausente');
      expect(error.storageType).toBe('local');
      expect(error.missingVariable).toBe('ATTACHMENT_SAVE_DIR');
    });
  });
  
  describe('Factory Methods - conforme cenários da spec', () => {
    test('forLocalStorage deve criar exceção específica para storage local', () => {
      const error = NotDownloadPathException.forLocalStorage();
      
      expect(error).toBeInstanceOf(NotDownloadPathException);
      expect(error.message).toBe('Variável obrigatória ATTACHMENT_SAVE_DIR não está definida para storage local');
      expect(error.storageType).toBe('local');
      expect(error.missingVariable).toBe('ATTACHMENT_SAVE_DIR');
    });
    
    test('forS3Storage deve criar exceção específica para storage S3', () => {
      const error = NotDownloadPathException.forS3Storage();
      
      expect(error).toBeInstanceOf(NotDownloadPathException);
      expect(error.message).toBe('Variável obrigatória ATTACHMENT_BUCKET não está definida para storage S3');
      expect(error.storageType).toBe('s3');
      expect(error.missingVariable).toBe('ATTACHMENT_BUCKET');
    });
    
    test('forUnconfiguredStorage deve criar exceção genérica', () => {
      const error = NotDownloadPathException.forUnconfiguredStorage();
      
      expect(error).toBeInstanceOf(NotDownloadPathException);
      expect(error.message).toBe('Configuração de storage não definida - nenhuma estratégia de storage válida encontrada');
      expect(error.storageType).toBe('unknown');
      expect(error.missingVariable).toBe('');
    });
  });
  
  describe('Stack trace', () => {
    test('deve manter stack trace limpo', () => {
      const error = new NotDownloadPathException('Teste');
      
      expect(error.stack).toBeDefined();
      expect(error.stack).toContain('NotDownloadPathException');
    });
  });
  
  describe('Herança de Error', () => {
    test('deve ser instância de Error nativo', () => {
      const error = NotDownloadPathException.forLocalStorage();
      
      expect(error instanceof Error).toBe(true);
      expect(error instanceof NotDownloadPathException).toBe(true);
    });
    
    test('deve funcionar com instanceof check', () => {
      const error = NotDownloadPathException.forS3Storage();
      
      expect(error instanceof NotDownloadPathException).toBe(true);
      expect(error instanceof Error).toBe(true);
    });
  });
});