/**
 * Utilitário para configuração centralizada do limite de tamanho de attachments
 * 
 * Implementa o padrão de configuração do change save-attachment-pipeline
 * permitindo reutilização consistente do limite em todas as etapas:
 * - Parse/validação
 * - Validação de PDF
 * - Pipeline de salvamento
 */
export class SizeConfigUtil {
  /**
   * Obtém o limite de tamanho configurado para attachments
   * 
   * Ordem de prioridade:
   * 1. Parâmetro explícito maxSizeMB
   * 2. Variável de ambiente MAX_ATTACHMENT_SIZE_MB 
   * 3. Default 10MB
   * 
   * @param maxSizeMB - Limite explícito em MB (opcional)
   * @returns Limite em MB
   */
  static getMaxAttachmentSizeMB(maxSizeMB?: number): number {
    if (maxSizeMB !== undefined && maxSizeMB > 0) {
      return maxSizeMB;
    }

    // Tenta ler da variável de ambiente
    if (process.env.MAX_ATTACHMENT_SIZE_MB) {
      const parsed = parseInt(process.env.MAX_ATTACHMENT_SIZE_MB, 10);
      if (!isNaN(parsed) && parsed > 0) {
        return parsed;
      }
    }

    // Default 10MB conforme especificação
    return 10;
  }

  /**
   * Obtém o limite de tamanho em bytes
   * 
   * @param maxSizeMB - Limite explícito em MB (opcional)
   * @returns Limite em bytes
   */
  static getMaxAttachmentSizeBytes(maxSizeMB?: number): number {
    return this.getMaxAttachmentSizeMB(maxSizeMB) * 1024 * 1024;
  }

  /**
   * Valida se um tamanho está dentro do limite configurado
   * 
   * @param sizeBytes - Tamanho em bytes a validar
   * @param maxSizeMB - Limite explícito em MB (opcional)
   * @returns true se dentro do limite
   */
  static isWithinSizeLimit(sizeBytes: number, maxSizeMB?: number): boolean {
    return sizeBytes <= this.getMaxAttachmentSizeBytes(maxSizeMB);
  }

  /**
   * Gera mensagem de erro para tamanho excedido
   * 
   * @param sizeBytes - Tamanho atual em bytes
   * @param maxSizeMB - Limite explícito em MB (opcional)
   * @returns Mensagem de erro formatada
   */
  static getSizeExceededMessage(sizeBytes: number, maxSizeMB?: number): string {
    const sizeMB = (sizeBytes / (1024 * 1024)).toFixed(2);
    const limitMB = this.getMaxAttachmentSizeMB(maxSizeMB).toFixed(2);
    return `Tamanho do arquivo (${sizeMB}MB) excede o limite de ${limitMB}MB`;
  }
}