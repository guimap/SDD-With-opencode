import { AttachmentSaveService } from '../AttachmentSaveService';
import { MockAttachmentStorageStrategy } from '../MockAttachmentStorageStrategy';
import { AttachmentSaveException } from '../../exceptions/AttachmentSaveException';
import { Attachment } from '../../models/Attachment';

describe('AttachmentSaveService - Propagação de Exceções', () => {
  let saveService: AttachmentSaveService;
  let mockStorage: MockAttachmentStorageStrategy;

  beforeEach(() => {
    mockStorage = new MockAttachmentStorageStrategy();
    saveService = new AttachmentSaveService(mockStorage);
  });

  const createValidPdfAttachment = (filename: string): Attachment => ({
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

  const createInvalidAttachment = (filename: string): Attachment => ({
    filename,
    mimeType: 'text/plain',
    content: 'dGVzdGU=', // Base64 de "teste"
    size: 512,
    isValidPdf: false,
    validationDetails: {
      hasPdfSignature: false,
      mimeTypeValidated: false,
      contentValidated: false,
      messages: ['Não é um PDF']
    }
  });

  describe('Propagação de Exceções de Falha', () => {
    it('deve propagar exceção de falha de permissão e interromper pipeline', async () => {
      // Arrange: Configura mock para falhar com erro de permissão
      mockStorage.simulateFailure(true, 'permission');
      const attachments = [
        createValidPdfAttachment('documento1.pdf'),
        createValidPdfAttachment('documento2.pdf')
      ];

      // Act & Assert: Deve lançar exceção e não processar segundo attachment
      await expect(saveService.saveAttachments(attachments))
        .rejects
        .toThrow(AttachmentSaveException);

      // Verifica que é especificamente um erro de permissão
      try {
        await saveService.saveAttachments(attachments);
      } catch (error) {
        expect(error).toBeInstanceOf(AttachmentSaveException);
        expect((error as AttachmentSaveException).errorCode).toBe('PERMISSION_DENIED');
        expect((error as AttachmentSaveException).filename).toBe('documento1.pdf');
        expect((error as AttachmentSaveException).details).toContain('Acesso negado');
      }
    });

    it('deve propagar exceção de espaço em disco e interromper pipeline', async () => {
      // Arrange: Configura mock para falhar com erro de espaço
      mockStorage.simulateFailure(true, 'disk_space');
      const attachments = [createValidPdfAttachment('arquivo_grande.pdf')];

      // Act & Assert
      await expect(saveService.saveAttachments(attachments))
        .rejects
        .toThrow(AttachmentSaveException);

      try {
        await saveService.saveAttachments(attachments);
      } catch (error) {
        expect(error).toBeInstanceOf(AttachmentSaveException);
        expect((error as AttachmentSaveException).errorCode).toBe('DISK_SPACE_FULL');
        expect((error as AttachmentSaveException).details).toContain('Espaço em disco insuficiente');
      }
    });

    it('deve propagar exceção de rede (S3) e interromper pipeline', async () => {
      // Arrange: Configura mock para falhar com erro de rede
      mockStorage.simulateFailure(true, 'network');
      const attachments = [createValidPdfAttachment('upload_s3.pdf')];

      // Act & Assert
      await expect(saveService.saveAttachments(attachments))
        .rejects
        .toThrow(AttachmentSaveException);

      try {
        await saveService.saveAttachments(attachments);
      } catch (error) {
        expect(error).toBeInstanceOf(AttachmentSaveException);
        expect((error as AttachmentSaveException).errorCode).toBe('NETWORK_ERROR');
        expect((error as AttachmentSaveException).details).toContain('Timeout de conexão');
      }
    });

    it('deve interromper processamento no primeiro erro (não processar attachments subsequentes)', async () => {
      // Arrange: Mock que falha no primeiro attachment
      mockStorage.simulateFailure(true, 'permission');
      const attachments = [
        createValidPdfAttachment('primeiro.pdf'),
        createValidPdfAttachment('segundo.pdf'),
        createValidPdfAttachment('terceiro.pdf')
      ];

      // Act & Assert: Deve falhar no primeiro e não processar os outros
      try {
        await saveService.saveAttachments(attachments);
        fail('Deveria ter lançado exceção');
      } catch (error) {
        expect(error).toBeInstanceOf(AttachmentSaveException);
        expect((error as AttachmentSaveException).filename).toBe('primeiro.pdf');
      }
    });

    it('deve propagar exceção de configuração inválida', async () => {
      // Arrange: Mock com configuração inválida
      mockStorage.setConfigurationValid(false);
      const attachments = [createValidPdfAttachment('teste.pdf')];

      // Act & Assert
      await expect(saveService.saveAttachments(attachments))
        .rejects
        .toThrow('Configuração de storage inválida');
    });

    it('deve transformar exceções genéricas em AttachmentSaveException', async () => {
      // Arrange: Mock configurado para lançar erro genérico
      mockStorage.simulateFailure(true, 'general');
      const attachments = [createValidPdfAttachment('erro_geral.pdf')];

      // Act & Assert
      await expect(saveService.saveAttachments(attachments))
        .rejects
        .toThrow(AttachmentSaveException);

      try {
        await saveService.saveAttachments(attachments);
      } catch (error) {
        expect(error).toBeInstanceOf(AttachmentSaveException);
        expect((error as AttachmentSaveException).errorCode).toBe('CONFIGURATION_ERROR');
      }
    });
  });

  describe('Sucesso sem Exceções', () => {
    it('deve salvar todos os attachments válidos quando não há falhas', async () => {
      // Arrange: Mock configurado para sucesso
      mockStorage.simulateFailure(false);
      const attachments = [
        createValidPdfAttachment('doc1.pdf'),
        createValidPdfAttachment('doc2.pdf')
      ];

      // Act
      const result = await saveService.saveAttachments(attachments);

      // Assert: Todos salvos com sucesso
      expect(result.success).toBe(true);
      expect(result.totalProcessed).toBe(2);
      expect(result.totalSaved).toBe(2);
      expect(result.firstFailure).toBeUndefined();
      expect(result.errorMessage).toBeUndefined();
      expect(result.results).toHaveLength(2);
      expect(result.results.every(r => r.success)).toBe(true);
    });

    it('deve filtrar apenas PDFs válidos por padrão', async () => {
      // Arrange: Mix de attachments válidos e inválidos
      mockStorage.simulateFailure(false);
      const attachments = [
        createValidPdfAttachment('valido.pdf'),
        createInvalidAttachment('invalido.txt'),
        createValidPdfAttachment('outro_valido.pdf')
      ];

      // Act
      const result = await saveService.saveAttachments(attachments, true);

      // Assert: Apenas os 2 PDFs válidos foram processados
      expect(result.success).toBe(true);
      expect(result.totalProcessed).toBe(3); // total fornecido
      expect(result.totalSaved).toBe(2); // apenas os válidos
      expect(result.results).toHaveLength(2);
    });

    it('deve contar attachments elegíveis corretamente', () => {
      // Arrange
      const attachments = [
        createValidPdfAttachment('valido1.pdf'),
        createInvalidAttachment('invalido.txt'),
        createValidPdfAttachment('valido2.pdf')
      ];

      // Act & Assert
      expect(saveService.countEligibleAttachments(attachments, true)).toBe(2);
      expect(saveService.countEligibleAttachments(attachments, false)).toBe(3);
    });
  });

  describe('Conformidade com Especificação', () => {
    it('deve seguir especificação: "nenhum attachment adicional DEVE ser processado após a falha"', async () => {
      // Arrange: Mock que sempre falha
      mockStorage.simulateFailure(true, 'permission');
      const attachments = [
        createValidPdfAttachment('arquivo1.pdf'),
        createValidPdfAttachment('arquivo2.pdf'),
        createValidPdfAttachment('arquivo3.pdf')
      ];

      // Act
      let exception: AttachmentSaveException | null = null;
      try {
        await saveService.saveAttachments(attachments);
      } catch (error) {
        exception = error as AttachmentSaveException;
      }

      // Assert: Exceção foi lançada e processamento interrompido
      expect(exception).not.toBeNull();
      expect(exception!.filename).toBe('arquivo1.pdf'); // Falhou no primeiro
    });

    it('deve seguir especificação: "sistema DEVE lançar exceção e interromper o processamento"', async () => {
      // Arrange
      mockStorage.simulateFailure(true, 'network');
      const attachments = [createValidPdfAttachment('network_fail.pdf')];

      // Act & Assert: Deve lançar exceção (não retornar erro silencioso)
      await expect(saveService.saveAttachments(attachments))
        .rejects
        .toThrow(AttachmentSaveException);

      // Não deve retornar resultado de "sucesso parcial"
      let thrownException = false;
      try {
        await saveService.saveAttachments(attachments);
      } catch {
        thrownException = true;
      }
      expect(thrownException).toBe(true);
    });
  });
});