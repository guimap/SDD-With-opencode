import { IStorageStrategy, NotDownloadPathException } from '../interfaces/IStorageStrategy';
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
   * @returns IStorageStrategy configurada e validada
   * @throws NotDownloadPathException se nenhuma configuração válida for encontrada
   */
  static selectStrategy(): IStorageStrategy {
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
   * Detecta o tipo de storage configurado sem criar a strategy
   * 
   * Útil para logging ou decisões condicionais sem instanciar a strategy.
   * 
   * @returns StorageType detectado ou null se nenhuma configuração válida
   */
  static detectStorageType(): StorageType | null {
    const bucketConfig = process.env.ATTACHMENT_BUCKET;
    const dirConfig = process.env.ATTACHMENT_SAVE_DIR;

    if (bucketConfig) {
      return StorageType.S3;
    }
    
    if (dirConfig) {
      return StorageType.LOCAL;
    }
    
    return null;
  }

  /**
   * Cria strategy específica baseada no tipo fornecido
   * 
   * Útil para testes ou quando o tipo de storage é conhecido antecipadamente.
   * 
   * @param type - Tipo de storage desejado
   * @returns IStorageStrategy do tipo especificado
   * @throws NotDownloadPathException se configuração necessária estiver ausente
   */
  static createStrategy(type: StorageType): IStorageStrategy {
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
   * Valida se existe pelo menos uma configuração de storage
   * 
   * Útil para validação early no handler/CLI antes de processar.
   * 
   * @throws NotDownloadPathException se nenhuma configuração válida for encontrada
   */
  static validateStorageConfiguration(): void {
    const storageType = this.detectStorageType();
    if (!storageType) {
      throw new NotDownloadPathException(
        'Configuração de storage ausente. ' +
        'Configure ATTACHMENT_BUCKET para S3 ou ATTACHMENT_SAVE_DIR para storage local.'
      );
    }
  }
}