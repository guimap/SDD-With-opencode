import { IAttachmentStorageStrategy } from '../interfaces/IAttachmentStorageStrategy';
import { AttachmentSaveException } from '../errors/AttachmentSaveException';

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

  async save(filename: string, _content: string, _overwrite: boolean = true): Promise<string> {
    // Simula falha conforme configurado
    if (this.shouldFailOnSave) {
      switch (this.failureType) {
        case 'permission':
          throw new AttachmentSaveException(
            `Permission error saving ${filename}: Acesso negado ao diretório de destino`
          );
        case 'disk_space':
          throw new AttachmentSaveException(
            `Disk space error saving ${filename}: Espaço em disco insuficiente`
          );
        case 'network':
          throw new AttachmentSaveException(
            `Network error saving ${filename}: Timeout de conexão com o serviço S3`
          );
        default:
          throw new AttachmentSaveException(
            `General error saving ${filename}: Erro genérico de salvamento`
          );
      }
    }

    // Simula sucesso
    const mockPath = `mock://storage/${filename}`;
    return mockPath;
  }

  validateConfiguration(): boolean {
    if (!this.configurationValid) {
      throw new Error('Configuração de storage inválida');
    }
    return true;
  }
}
