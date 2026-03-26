import { Attachment } from '../models/Attachment';
import { IAttachmentStorageStrategy } from '../interfaces/IAttachmentStorageStrategy';
import { AttachmentSaveException } from '../exceptions/AttachmentSaveException';

/**
 * Mock da estratégia de storage para testes de propagação de exceções
 * 
 * Simula falhas de salvamento conforme configurado para validar
 * a propagação de exceções pela pipeline.
 */
export class MockAttachmentStorageStrategy implements IAttachmentStorageStrategy {
  private shouldFailOnSave: boolean = false;
  private failureType: 'permission' | 'disk_space' | 'network' | 'general' = 'general';
  private configurationValid: boolean = true;

  /**
   * Configura mock para simular falha de salvamento
   * @param shouldFail - Se deve falhar
   * @param failureType - Tipo de falha a simular
   */
  simulateFailure(shouldFail: boolean, failureType: 'permission' | 'disk_space' | 'network' | 'general' = 'general'): void {
    this.shouldFailOnSave = shouldFail;
    this.failureType = failureType;
  }

  /**
   * Configura mock para simular configuração inválida
   * @param isValid - Se configuração é válida
   */
  setConfigurationValid(isValid: boolean): void {
    this.configurationValid = isValid;
  }

  async save(attachment: Attachment, _allowOverwrite: boolean = true): Promise<string> {
    // _allowOverwrite é aceito mas não usado no mock
    // Simula falha conforme configurado
    if (this.shouldFailOnSave) {
      switch (this.failureType) {
        case 'permission':
          throw AttachmentSaveException.forPermissionError(
            attachment.filename, 
            'Acesso negado ao diretório de destino'
          );
        case 'disk_space':
          throw AttachmentSaveException.forDiskSpaceError(
            attachment.filename,
            'Espaço em disco insuficiente'
          );
        case 'network':
          throw AttachmentSaveException.forNetworkError(
            attachment.filename,
            'Timeout de conexão com o serviço S3'
          );
        default:
          throw AttachmentSaveException.forConfigurationError(
            attachment.filename,
            'Erro genérico de salvamento'
          );
      }
    }

    // Simula sucesso
    const mockPath = `mock://storage/${attachment.filename}`;
    return mockPath;
  }

  validateConfiguration(): void {
    if (!this.configurationValid) {
      throw new Error('Configuração de storage inválida');
    }
  }
}