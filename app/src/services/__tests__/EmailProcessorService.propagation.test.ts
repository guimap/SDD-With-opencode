import { EmailProcessorService } from '../EmailProcessorService';
import { MockAttachmentStorageStrategy } from '../MockAttachmentStorageStrategy';

describe('EmailProcessorService - Propagação de Exceções de Salvamento', () => {
  let mockStorage: MockAttachmentStorageStrategy;

  // Mock básico de email com PDF válido
  const mimeWithValidPdf = `Content-Type: multipart/mixed; boundary="boundary123"

--boundary123
Content-Type: text/plain

Teste de email com attachment PDF válido.

--boundary123
Content-Type: application/pdf; name="documento.pdf"
Content-Disposition: attachment; filename="documento.pdf"
Content-Transfer-Encoding: base64

JVBERi0xLjQKJcfsj6IKNSAwIG9iago8PC9MZW5ndGggNiAwIFI+PgpzdHJlYW0KDQogICAgICBD
b250ZcOqZG8gcGRmIHbDoWxpZG8gZGUgdGVzdGUNCmVuZHN0cmVhbQ0KZW5kb2JqCg0K

--boundary123--`;

  // Mock de email com PDF inválido
  const mimeWithInvalidPdf = `Content-Type: multipart/mixed; boundary="boundary456"

--boundary456
Content-Type: text/plain

Email com attachment inválido.

--boundary456
Content-Type: application/pdf; name="invalido.pdf"
Content-Disposition: attachment; filename="invalido.pdf"
Content-Transfer-Encoding: base64

Tm90IGEgcmVhbCBQREYgZmlsZQ==

--boundary456--`;

  beforeEach(() => {
    mockStorage = new MockAttachmentStorageStrategy();
  });

  describe('Propagação de Exceções na Pipeline Completa', () => {
    it('deve propagar exceção de falha de salvamento e interromper pipeline', async () => {
      // Arrange: Configura mock para falhar
      mockStorage.simulateFailure(true, 'permission');

      // Act & Assert: Deve lançar exceção propagada
      const result = await EmailProcessorService.processEmailWithSave(
        mimeWithValidPdf, 
        mockStorage
      );

      // Verifica que retornou erro devido à propagação de exceção
      expect(result.success).toBe(false);
      expect(result.error).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      expect(result.error).toContain('Falha ao salvar attachment');
      expect(result.error).toContain('documento.pdf');
      expect(result.details).toBeTruthy(); // Stack trace presente
    });

    it('deve propagar exceção de espaço em disco', async () => {
      // Arrange
      mockStorage.simulateFailure(true, 'disk_space');

      // Act
      const result = await EmailProcessorService.processEmailWithSave(
        mimeWithValidPdf, 
        mockStorage
      );

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      expect(result.error).toContain('Espaço em disco insuficiente');
    });

    it('deve propagar exceção de rede (S3)', async () => {
      // Arrange
      mockStorage.simulateFailure(true, 'network');

      // Act
      const result = await EmailProcessorService.processEmailWithSave(
        mimeWithValidPdf, 
        mockStorage
      );

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      expect(result.error).toContain('Timeout de conexão');
    });

    it('deve processar com sucesso quando storage funciona', async () => {
      // Arrange: Mock configurado para sucesso
      mockStorage.simulateFailure(false);

      // Act
      const result = await EmailProcessorService.processEmailWithSave(
        mimeWithValidPdf, 
        mockStorage
      );

      // Assert
      expect(result.success).toBe(true);
      expect(result.error).toBeUndefined();
      expect(result.email).toBeTruthy();
      expect(result.processingTime).toBeGreaterThanOrEqual(0);
    });

    it('deve funcionar normalmente quando não há attachments PDF válidos para salvar', async () => {
      // Arrange: Mock que falharia se chamado
      mockStorage.simulateFailure(true, 'permission');

      // Act: Processa email com PDF inválido (não deve chamar storage)
      const result = await EmailProcessorService.processEmailWithSave(
        mimeWithInvalidPdf, 
        mockStorage
      );

      // Assert: Deve ter sucesso pois não tentou salvar nada
      expect(result.success).toBe(true);
      expect(result.email).toBeTruthy();
    });

    it('deve propagar exceção de configuração inválida', async () => {
      // Arrange
      mockStorage.setConfigurationValid(false);

      // Act
      const result = await EmailProcessorService.processEmailWithSave(
        mimeWithValidPdf, 
        mockStorage
      );

      // Assert
      expect(result.success).toBe(false);
      expect(result.error).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      expect(result.error).toContain('Configuração de storage inválida');
    });
  });

  describe('Compatibilidade com Versão Original', () => {
    it('deve manter comportamento original quando processEmail() é chamado sem storage', async () => {
      // Act: Usa método original (sem salvamento)
      const result = await EmailProcessorService.processEmail(mimeWithValidPdf);

      // Assert: Deve processar normalmente, apenas sem salvar
      expect(result.success).toBe(true);
      expect(result.email).toBeTruthy();
      expect(result.email?.attachments).toHaveLength(1);
    });

    it('deve processar PDF inválido sem tentar salvar', async () => {
      // Act
      const result = await EmailProcessorService.processEmail(mimeWithInvalidPdf);

      // Assert
      expect(result.success).toBe(true);
      expect(result.email?.attachments[0]?.isValidPdf).toBe(false);
    });
  });

  describe('Conformidade com Especificação de Interrupção', () => {
    it('deve seguir spec: "se falhar ao salvar, DEVE lançar exceção e interromper o processamento"', async () => {
      // Arrange
      mockStorage.simulateFailure(true, 'general');

      // Act
      const result = await EmailProcessorService.processEmailWithSave(
        mimeWithValidPdf, 
        mockStorage
      );

      // Assert: Pipeline foi interrompida (success=false, não tentou continuar)
      expect(result.success).toBe(false);
      expect(result.error).toBeTruthy();
      expect(result.email).toBeUndefined(); // Não retorna email parcialmente processado
    });

    it('deve manter mensagem de erro padrão conforme especificação', async () => {
      // Arrange
      mockStorage.simulateFailure(true, 'permission');

      // Act
      const result = await EmailProcessorService.processEmailWithSave(
        mimeWithValidPdf, 
        mockStorage
      );

      // Assert: Mensagem segue padrão "Erro XPTO ocorrido, DEVEMOS lidar com exceção"
      expect(result.error).toMatch(/^Erro XPTO ocorrido, DEVEMOS lidar com exceção:/);
    });
  });
});