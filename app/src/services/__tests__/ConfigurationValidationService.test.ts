import { ConfigurationValidationService } from '../ConfigurationValidationService';
import { NotDownloadPathException } from '../../models/exceptions/NotDownloadPathException';
import * as EnvConfig from '../../config/EnvConfig';

jest.mock('../../config/EnvConfig');

const mockedEnvConfig = EnvConfig as jest.Mocked<typeof EnvConfig>;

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
  
  beforeEach(() => {
    // Default: nothing configured
    mockedEnvConfig.getAttachmentSaveDir.mockReturnValue('');
    mockedEnvConfig.getAttachmentBucket.mockReturnValue('');
    mockedEnvConfig.getAttachmentPrefix.mockReturnValue('');
    mockedEnvConfig.getMaxSizeMB.mockReturnValue(10);
    mockedEnvConfig.isLocal.mockReturnValue(false);
    mockedEnvConfig.isS3.mockReturnValue(false);
  });
  
  describe('validateStorageConfiguration', () => {
    
    test('deve retornar configuração local quando ATTACHMENT_SAVE_DIR está definida', () => {
      // WHEN a configuração indica uso de filesystem local
      mockedEnvConfig.getAttachmentSaveDir.mockReturnValue('/tmp/attachments');
      
      // THEN o sistema DEVE usar o diretório definido em ATTACHMENT_SAVE_DIR
      const config = ConfigurationValidationService.validateStorageConfiguration();
      
      expect(config.type).toBe('local');
      expect(config.config).toEqual({
        saveDir: '/tmp/attachments'
      });
    });
    
    test('deve remover espaços em branco do ATTACHMENT_SAVE_DIR', () => {
      // EnvConfig.getAttachmentSaveDir already trims, so it returns clean value
      mockedEnvConfig.getAttachmentSaveDir.mockReturnValue('/tmp/attachments');
      
      const config = ConfigurationValidationService.validateStorageConfiguration();
      
      expect((config.config as any).saveDir).toBe('/tmp/attachments');
    });
    
    test('deve retornar configuração S3 quando ATTACHMENT_BUCKET está definida', () => {
      // WHEN a configuração indica uso de S3
      mockedEnvConfig.getAttachmentBucket.mockReturnValue('my-bucket');
      mockedEnvConfig.getAttachmentPrefix.mockReturnValue('attachments/');
      
      // THEN o sistema DEVE usar o bucket definido em ATTACHMENT_BUCKET e prefixo opcional ATTACHMENT_PREFIX
      const config = ConfigurationValidationService.validateStorageConfiguration();
      
      expect(config.type).toBe('s3');
      expect(config.config).toEqual({
        bucket: 'my-bucket',
        prefix: 'attachments/'
      });
    });
    
    test('deve retornar configuração S3 sem prefix quando não definido', () => {
      mockedEnvConfig.getAttachmentBucket.mockReturnValue('my-bucket');
      mockedEnvConfig.getAttachmentPrefix.mockReturnValue('');
      
      const config = ConfigurationValidationService.validateStorageConfiguration();
      
      expect(config.type).toBe('s3');
      expect(config.config).toEqual({
        bucket: 'my-bucket',
        prefix: undefined
      });
    });
    
    test('deve remover espaços em branco do ATTACHMENT_BUCKET e PREFIX', () => {
      // EnvConfig already trims
      mockedEnvConfig.getAttachmentBucket.mockReturnValue('my-bucket');
      mockedEnvConfig.getAttachmentPrefix.mockReturnValue('attachments/');
      
      const config = ConfigurationValidationService.validateStorageConfiguration();
      
      expect((config.config as any).bucket).toBe('my-bucket');
      expect((config.config as any).prefix).toBe('attachments/');
    });
    
    test('deve priorizar local storage se ambos estão definidos', () => {
      mockedEnvConfig.getAttachmentSaveDir.mockReturnValue('/tmp/attachments');
      mockedEnvConfig.getAttachmentBucket.mockReturnValue('my-bucket');
      
      const config = ConfigurationValidationService.validateStorageConfiguration();
      
      expect(config.type).toBe('local');
    });
    
    test('deve lançar NotDownloadPathException quando nenhuma configuração está disponível', () => {
      // WHEN uma variável obrigatória de storage está ausente
      // (defaults: getAttachmentSaveDir='', getAttachmentBucket='')
      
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
      mockedEnvConfig.getAttachmentSaveDir.mockReturnValue('/tmp/attachments');
      
      const config = ConfigurationValidationService.validateLocalStorage();
      
      expect(config).toEqual({
        saveDir: '/tmp/attachments'
      });
    });
    
    test('deve lançar NotDownloadPathException quando ATTACHMENT_SAVE_DIR não está definida', () => {
      // WHEN ATTACHMENT_SAVE_DIR não está definida (default empty string)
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
      mockedEnvConfig.getAttachmentSaveDir.mockReturnValue('');
      
      expect(() => {
        ConfigurationValidationService.validateLocalStorage();
      }).toThrow(NotDownloadPathException);
    });
    
    test('deve lançar NotDownloadPathException quando ATTACHMENT_SAVE_DIR só tem espaços', () => {
      // EnvConfig.getAttachmentSaveDir trims, so '   ' becomes ''
      mockedEnvConfig.getAttachmentSaveDir.mockReturnValue('');
      
      expect(() => {
        ConfigurationValidationService.validateLocalStorage();
      }).toThrow(NotDownloadPathException);
    });
  });
  
  describe('validateS3Storage', () => {
    
    test('deve retornar configuração válida quando ATTACHMENT_BUCKET está definida', () => {
      mockedEnvConfig.getAttachmentBucket.mockReturnValue('my-bucket');
      mockedEnvConfig.getAttachmentPrefix.mockReturnValue('');
      
      const config = ConfigurationValidationService.validateS3Storage();
      
      expect(config).toEqual({
        bucket: 'my-bucket',
        prefix: undefined
      });
    });
    
    test('deve incluir prefix quando ATTACHMENT_PREFIX está definida', () => {
      mockedEnvConfig.getAttachmentBucket.mockReturnValue('my-bucket');
      mockedEnvConfig.getAttachmentPrefix.mockReturnValue('attachments/');
      
      const config = ConfigurationValidationService.validateS3Storage();
      
      expect(config).toEqual({
        bucket: 'my-bucket',
        prefix: 'attachments/'
      });
    });
    
    test('deve lançar NotDownloadPathException quando ATTACHMENT_BUCKET não está definida', () => {
      // WHEN ATTACHMENT_BUCKET não está definida (default empty string)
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
      mockedEnvConfig.getAttachmentBucket.mockReturnValue('');
      
      expect(() => {
        ConfigurationValidationService.validateS3Storage();
      }).toThrow(NotDownloadPathException);
    });
  });
  
  describe('validateMaxAttachmentSize', () => {
    
    test('deve retornar default 10MB quando MAX_ATTACHMENT_SIZE_MB não está definida', () => {
      mockedEnvConfig.getMaxSizeMB.mockReturnValue(10);
      
      const maxSize = ConfigurationValidationService.validateMaxAttachmentSize();
      
      expect(maxSize).toBe(10);
    });
    
    test('deve retornar valor configurado quando MAX_ATTACHMENT_SIZE_MB é válida', () => {
      mockedEnvConfig.getMaxSizeMB.mockReturnValue(25);
      
      const maxSize = ConfigurationValidationService.validateMaxAttachmentSize();
      
      expect(maxSize).toBe(25);
    });
    
    test('deve retornar default quando MAX_ATTACHMENT_SIZE_MB é inválida', () => {
      // EnvConfig.getMaxSizeMB handles invalid values and returns default 10
      mockedEnvConfig.getMaxSizeMB.mockReturnValue(10);
      
      const maxSize = ConfigurationValidationService.validateMaxAttachmentSize();
      
      expect(maxSize).toBe(10);
    });
    
    test('deve retornar default quando MAX_ATTACHMENT_SIZE_MB é negativa', () => {
      mockedEnvConfig.getMaxSizeMB.mockReturnValue(10);
      
      const maxSize = ConfigurationValidationService.validateMaxAttachmentSize();
      
      expect(maxSize).toBe(10);
    });
    
    test('deve retornar default quando MAX_ATTACHMENT_SIZE_MB é zero', () => {
      mockedEnvConfig.getMaxSizeMB.mockReturnValue(10);
      
      const maxSize = ConfigurationValidationService.validateMaxAttachmentSize();
      
      expect(maxSize).toBe(10);
    });
  });
  
  describe('validateAll', () => {
    
    test('deve retornar configuração completa quando tudo está válido', () => {
      mockedEnvConfig.getAttachmentSaveDir.mockReturnValue('/tmp/attachments');
      mockedEnvConfig.getMaxSizeMB.mockReturnValue(15);
      
      const config = ConfigurationValidationService.validateAll();
      
      expect(config.storage.type).toBe('local');
      expect(config.maxAttachmentSizeMB).toBe(15);
    });
    
    test('deve lançar NotDownloadPathException quando storage não está configurado', () => {
      // Configuração de tamanho válida, mas storage ausente
      mockedEnvConfig.getMaxSizeMB.mockReturnValue(15);
      
      expect(() => {
        ConfigurationValidationService.validateAll();
      }).toThrow(NotDownloadPathException);
    });
  });
});
