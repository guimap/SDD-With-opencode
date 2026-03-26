import { IAttachmentStorageStrategy } from '../interfaces/IAttachmentStorageStrategy';
import { NotDownloadPathException } from '../interfaces/IStorageStrategy';
import { LocalStorageStrategy } from './LocalStorageStrategy';
import { S3StorageStrategy } from './S3StorageStrategy';

/**
 * Tipos de storage strategy disponíveis
 */
export enum StorageType {
  LOCAL = 'local',
  S3 = 's3'
}

/**
 * Factory para criar e selecionar estratégias de storage
 * 
 * Implementa a lógica de seleção baseada em configurações de ambiente.
 * Valida as configurações necessárias no momento da seleção.
 */
export class StorageStrategySelector {
  /**
   * Seleciona e cria strategy baseada na configuração de ambiente
   * 
   * A seleção segue estas regras:
   * 1. Se ATTACHMENT_BUCKET está definido -> S3Strategy
   * 2. Se ATTACHMENT_SAVE_DIR está definido -> LocalStrategy  
   * 3. Se ambos estão definidos -> S3Strategy (precedência)
   * 4. Se nenhum está definido -> throw NotDownloadPathException
   * 
   * @returns IAttachmentStorageStrategy configurada e validada
   * @throws NotDownloadPathException se nenhuma configuração válida for encontrada
   */
  static selectStrategy(): IAttachmentStorageStrategy {
    const bucketConfig = process.env.ATTACHMENT_BUCKET;
    const dirConfig = process.env.ATTACHMENT_SAVE_DIR;

    // S3 tem precedência se ambos estão configurados
    if (bucketConfig) {
      return new S3StorageStrategy();
    }
    
    // Local storage como fallback
    if (dirConfig) {
      return new LocalStorageStrategy();
    }
    
    // Nenhuma configuração encontrada
    throw new NotDownloadPathException(
      'Nenhuma configuração de storage encontrada. ' +
      'Configure ATTACHMENT_BUCKET para S3 ou ATTACHMENT_SAVE_DIR para storage local.'
    );
  }

  /**
   * Cria strategy baseada no tipo especificado
   * 
   * @param type Tipo de storage strategy
   * @returns IAttachmentStorageStrategy do tipo solicitado
   * @throws Error se tipo não é suportado
   */
  static createStrategy(type?: StorageType): IAttachmentStorageStrategy {
    if (!type) {
      return this.selectStrategy();
    }

    switch (type) {
      case StorageType.LOCAL:
        return new LocalStorageStrategy();
      case StorageType.S3:
        return new S3StorageStrategy();
      default:
        throw new Error(`Tipo de storage não suportado: ${type}`);
    }
  }

  /**
   * Valida se a configuração de storage está presente
   * 
   * @param type Tipo específico para validar (opcional)
   * @throws NotDownloadPathException se configuração obrigatória estiver ausente
   */
  static validateStorageConfiguration(type?: StorageType): void {
    if (type) {
      // Valida configuração para um tipo específico
      switch (type) {
        case StorageType.LOCAL:
          if (!process.env.ATTACHMENT_SAVE_DIR) {
            throw new NotDownloadPathException(
              'ATTACHMENT_SAVE_DIR deve estar definido para Local Storage'
            );
          }
          break;
        case StorageType.S3:
          if (!process.env.ATTACHMENT_BUCKET) {
            throw new NotDownloadPathException(
              'ATTACHMENT_BUCKET deve estar definido para S3 Storage'
            );
          }
          break;
        default:
          throw new Error(`Tipo de storage não suportado: ${type}`);
      }
    } else {
      // Valida se pelo menos uma configuração está presente
      const bucketConfig = process.env.ATTACHMENT_BUCKET;
      const dirConfig = process.env.ATTACHMENT_SAVE_DIR;

      if (!bucketConfig && !dirConfig) {
        throw new NotDownloadPathException(
          'Nenhuma configuração de storage encontrada. ' +
          'Configure ATTACHMENT_BUCKET para S3 ou ATTACHMENT_SAVE_DIR para storage local.'
        );
      }
    }
  }

  /**
   * Determina o tipo de strategy com base na configuração atual
   * 
   * @returns StorageType atual ou null se nenhum configurado
   */
  static getCurrentType(): StorageType | null {
    const bucketConfig = process.env.ATTACHMENT_BUCKET;
    const dirConfig = process.env.ATTACHMENT_SAVE_DIR;

    // S3 tem precedência
    if (bucketConfig) {
      return StorageType.S3;
    }
    
    if (dirConfig) {
      return StorageType.LOCAL;
    }
    
    return null;
  }
}
