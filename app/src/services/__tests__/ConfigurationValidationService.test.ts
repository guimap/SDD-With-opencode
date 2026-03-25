import { ConfigurationValidationService } from '../ConfigurationValidationService';
import { NotDownloadPathException } from '../../models/exceptions/NotDownloadPathException';

/**
 * Testes unitários para ConfigurationValidationService
 * 
 * Baseado nos requisitos da spec save-email-attachments/spec.md:
 * - Requirement: Validar variáveis obrigatórias antes de processar
 * - Scenario: Strategy Local
 * - Scenario: Strategy S3
 * - Scenario: Variável ausente interrompe execução
 */

describe('ConfigurationValidationService', () => {
  
  // Mock das variáveis de ambiente para cada teste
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
    // Restaura env original após todos os testes
    process.env = originalEnv;
  });
  
  describe('validateStorageConfiguration', () => {
    
    test('deve retornar configuração local quando ATTACHMENT_SAVE_DIR está definida', () => {
      // WHEN a configuração indica uso de filesystem local
      process.env.ATTACHMENT_SAVE_DIR = '/tmp/attachments';
      
      // THEN o sistema DEVE usar o diretório definido em ATTACHMENT_SAVE_DIR
      const config = ConfigurationValidationService.validateStorageConfiguration();
      
      expect(config.type).toBe('local');
      expect(config.config).toEqual({
        saveDir: '/tmp/attachments'
      });
    });
    
    test('deve remover espaços em branco do ATTACHMENT_SAVE_DIR', () => {
      process.env.ATTACHMENT_SAVE_DIR = '  /tmp/attachments  ';
      
      const config = ConfigurationValidationService.validateStorageConfiguration();
      
      expect((config.config as any).saveDir).toBe('/tmp/attachments');
    });
    
    test('deve retornar configuração S3 quando ATTACHMENT_BUCKET está definida', () => {
      // WHEN a configuração indica uso de S3
      process.env.ATTACHMENT_BUCKET = 'my-bucket';
      process.env.ATTACHMENT_PREFIX = 'attachments/';
      
      // THEN o sistema DEVE usar o bucket definido em ATTACHMENT_BUCKET e prefixo opcional ATTACHMENT_PREFIX
      const config = ConfigurationValidationService.validateStorageConfiguration();
      
      expect(config.type).toBe('s3');
      expect(config.config).toEqual({
        bucket: 'my-bucket',
        prefix: 'attachments/'
      });
    });
    
    test('deve retornar configuração S3 sem prefix quando não definido', () => {
      process.env.ATTACHMENT_BUCKET = 'my-bucket';
      
      const config = ConfigurationValidationService.validateStorageConfiguration();
      
      expect(config.type).toBe('s3');
      expect(config.config).toEqual({
        bucket: 'my-bucket',
        prefix: undefined
      });
    });
    
    test('deve remover espaços em branco do ATTACHMENT_BUCKET e PREFIX', () => {
      process.env.ATTACHMENT_BUCKET = '  my-bucket  ';
      process.env.ATTACHMENT_PREFIX = '  attachments/  ';
      
      const config = ConfigurationValidationService.validateStorageConfiguration();
      
      expect((config.config as any).bucket).toBe('my-bucket');
      expect((config.config as any).prefix).toBe('attachments/');
    });
    
    test('deve priorizar local storage se ambos estão definidos', () => {
      process.env.ATTACHMENT_SAVE_DIR = '/tmp/attachments';
      process.env.ATTACHMENT_BUCKET = 'my-bucket';
      
      const config = ConfigurationValidationService.validateStorageConfiguration();
      
      expect(config.type).toBe('local');
    });
    
    test('deve lançar NotDownloadPathException quando nenhuma configuração está disponível', () => {
      // WHEN uma variável obrigatória de storage está ausente
      // THEN o sistema DEVE lançar NotDownloadPathException
      expect(() => {
        ConfigurationValidationService.validateStorageConfiguration();
      }).toThrow(NotDownloadPathException);
      
      try {
        ConfigurationValidationService.validateStorageConfiguration();
      } catch (error) {
        expect(error).toBeInstanceOf(NotDownloadPathException);
        expect((error as NotDownloadPathException).storageType).toBe('unknown');
      }
    });
  });
  
  describe('validateLocalStorage', () => {
    
    test('deve retornar configuração válida quando ATTACHMENT_SAVE_DIR está definida', () => {
      process.env.ATTACHMENT_SAVE_DIR = '/tmp/attachments';
      
      const config = ConfigurationValidationService.validateLocalStorage();
      
      expect(config).toEqual({
        saveDir: '/tmp/attachments'
      });
    });
    
    test('deve lançar NotDownloadPathException quando ATTACHMENT_SAVE_DIR não está definida', () => {
      // WHEN ATTACHMENT_SAVE_DIR não está definida
      // THEN DEVE lançar exceção NotDownloadPathException
      expect(() => {
        ConfigurationValidationService.validateLocalStorage();
      }).toThrow(NotDownloadPathException);
      
      try {
        ConfigurationValidationService.validateLocalStorage();
      } catch (error) {
        expect((error as NotDownloadPathException).storageType).toBe('local');
        expect((error as NotDownloadPathException).missingVariable).toBe('ATTACHMENT_SAVE_DIR');
      }
    });
    
    test('deve lançar NotDownloadPathException quando ATTACHMENT_SAVE_DIR está vazia', () => {
      process.env.ATTACHMENT_SAVE_DIR = '';
      
      expect(() => {
        ConfigurationValidationService.validateLocalStorage();
      }).toThrow(NotDownloadPathException);
    });
    
    test('deve lançar NotDownloadPathException quando ATTACHMENT_SAVE_DIR só tem espaços', () => {
      process.env.ATTACHMENT_SAVE_DIR = '   ';
      
      expect(() => {
        ConfigurationValidationService.validateLocalStorage();
      }).toThrow(NotDownloadPathException);
    });
  });
  
  describe('validateS3Storage', () => {
    
    test('deve retornar configuração válida quando ATTACHMENT_BUCKET está definida', () => {
      process.env.ATTACHMENT_BUCKET = 'my-bucket';
      
      const config = ConfigurationValidationService.validateS3Storage();
      
      expect(config).toEqual({
        bucket: 'my-bucket',
        prefix: undefined
      });
    });
    
    test('deve incluir prefix quando ATTACHMENT_PREFIX está definida', () => {
      process.env.ATTACHMENT_BUCKET = 'my-bucket';
      process.env.ATTACHMENT_PREFIX = 'attachments/';
      
      const config = ConfigurationValidationService.validateS3Storage();
      
      expect(config).toEqual({
        bucket: 'my-bucket',
        prefix: 'attachments/'
      });
    });
    
    test('deve lançar NotDownloadPathException quando ATTACHMENT_BUCKET não está definida', () => {
      // WHEN ATTACHMENT_BUCKET não está definida
      // THEN DEVE lançar exceção NotDownloadPathException
      expect(() => {
        ConfigurationValidationService.validateS3Storage();
      }).toThrow(NotDownloadPathException);
      
      try {
        ConfigurationValidationService.validateS3Storage();
      } catch (error) {
        expect((error as NotDownloadPathException).storageType).toBe('s3');
        expect((error as NotDownloadPathException).missingVariable).toBe('ATTACHMENT_BUCKET');
      }
    });
    
    test('deve lançar NotDownloadPathException quando ATTACHMENT_BUCKET está vazia', () => {
      process.env.ATTACHMENT_BUCKET = '';
      
      expect(() => {
        ConfigurationValidationService.validateS3Storage();
      }).toThrow(NotDownloadPathException);
    });
  });
  
  describe('validateMaxAttachmentSize', () => {
    
    test('deve retornar default 10MB quando MAX_ATTACHMENT_SIZE_MB não está definida', () => {
      const maxSize = ConfigurationValidationService.validateMaxAttachmentSize();
      
      expect(maxSize).toBe(10);
    });
    
    test('deve retornar valor configurado quando MAX_ATTACHMENT_SIZE_MB é válida', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = '25';
      
      const maxSize = ConfigurationValidationService.validateMaxAttachmentSize();
      
      expect(maxSize).toBe(25);
    });
    
    test('deve retornar default quando MAX_ATTACHMENT_SIZE_MB é inválida', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = 'abc';
      
      const maxSize = ConfigurationValidationService.validateMaxAttachmentSize();
      
      expect(maxSize).toBe(10);
    });
    
    test('deve retornar default quando MAX_ATTACHMENT_SIZE_MB é negativa', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = '-5';
      
      const maxSize = ConfigurationValidationService.validateMaxAttachmentSize();
      
      expect(maxSize).toBe(10);
    });
    
    test('deve retornar default quando MAX_ATTACHMENT_SIZE_MB é zero', () => {
      process.env.MAX_ATTACHMENT_SIZE_MB = '0';
      
      const maxSize = ConfigurationValidationService.validateMaxAttachmentSize();
      
      expect(maxSize).toBe(10);
    });
  });
  
  describe('validateAll', () => {
    
    test('deve retornar configuração completa quando tudo está válido', () => {
      process.env.ATTACHMENT_SAVE_DIR = '/tmp/attachments';
      process.env.MAX_ATTACHMENT_SIZE_MB = '15';
      
      const config = ConfigurationValidationService.validateAll();
      
      expect(config.storage.type).toBe('local');
      expect(config.maxAttachmentSizeMB).toBe(15);
    });
    
    test('deve lançar NotDownloadPathException quando storage não está configurado', () => {
      // Configuração de tamanho válida, mas storage ausente
      process.env.MAX_ATTACHMENT_SIZE_MB = '15';
      
      expect(() => {
        ConfigurationValidationService.validateAll();
      }).toThrow(NotDownloadPathException);
    });
  });
});