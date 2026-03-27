import * as fs from 'fs';
import { EmailProcessorService } from '../services/EmailProcessorService';
import { Email } from '../models/Email';
import { ConfigurationValidationService } from '../services/ConfigurationValidationService';
import { NotDownloadPathException } from '../models/exceptions/NotDownloadPathException';
import * as EnvConfig from '../config/EnvConfig';

/**
 * Interface do resultado do CLI
 */
export interface CliResult {
  success: boolean;
  email?: Email;
  error?: {
    message: string;
    details?: string;
  };
}

/**
 * Handler CLI para processamento de emails MIME
 * Implementa tratamento de erros com mensagem padrão conforme spec
 */
export class CliHandler {
  /**
   * Processa um arquivo MIME e retorna resultado formatado
   * @param filePath Caminho para o arquivo MIME
   * @returns Resultado do processamento com tratamento de erros
   */
  static async processFile(filePath: string): Promise<CliResult> {
    try {
      // VALIDAÇÃO OBRIGATÓRIA: Verificar configuração de storage antes de processar
      // Conforme spec, deve lançar NotDownloadPathException se variáveis obrigatórias estão ausentes
      ConfigurationValidationService.validateAll();
      
      // Valida se o arquivo existe
      if (!fs.existsSync(filePath)) {
        return {
          success: false,
          error: {
            message: 'Erro XPTO ocorrido, DEVEMOS lidar com exceção',
            details: `Arquivo não encontrado: ${filePath}`
          }
        };
      }

      // Lê o conteúdo do arquivo
      const mimeContent = fs.readFileSync(filePath, 'utf8');

      // Lê limite de tamanho via EnvConfig
      const maxSizeMB = EnvConfig.getMaxSizeMB();

      // Processa o email com validações (incluindo configuração de storage)
      const result = await EmailProcessorService.processEmail(mimeContent, maxSizeMB);

      if (result.success && result.email) {
        // Retorna resultado de sucesso
        return {
          success: true,
          email: result.email
        };
      } else {
        // Retorna resultado de erro
        return {
          success: false,
          error: {
            message: 'Erro XPTO ocorrido, DEVEMOS lidar com exceção',
            details: result.error
          }
        };
      }
    } catch (error) {
      // Tratamento específico para NotDownloadPathException (configuração ausente)
      if (error instanceof NotDownloadPathException) {
        return {
          success: false,
          error: {
            message: 'Erro XPTO ocorrido, DEVEMOS lidar com exceção',
            details: `${error.message} (${error.storageType}: ${error.missingVariable})`
          }
        };
      }
      
      // Tratamento de erros com mensagem padrão conforme spec
      // TODO: Evoluir para logs estruturados, métricas, dead letter queue
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      return {
        success: false,
        error: {
          message: 'Erro XPTO ocorrido, DEVEMOS lidar com exceção',
          details: errorMessage
        }
      };
    }
  }

  /**
   * Formata o resultado para output JSON
   * @param result Resultado do processamento
   * @returns JSON formatado
   */
  static formatOutput(result: CliResult): string {
    if (result.success && result.email) {
      // Formata email para output legível
      return JSON.stringify({
        success: true,
        email: {
          headers: result.email.headers,
          body: result.email.body.substring(0, 200) + (result.email.body.length > 200 ? '...' : ''),
          attachments: result.email.attachments.map(att => ({
            filename: att.filename,
            mimeType: att.mimeType,
            size: att.size,
            isValidPdf: att.isValidPdf,
            validationDetails: att.validationDetails
          })),
          metadata: result.email.metadata
        }
      }, null, 2);
    } else {
      // Formata erro para output
      return JSON.stringify({
        success: false,
        error: result.error
      }, null, 2);
    }
  }

  /**
   * Método principal do CLI
   * @param args Argumentos da linha de comando
   */
  static async main(args: string[]): Promise<void> {
    try {
      // VALIDAÇÃO EARLY: Verificar configuração de storage antes de validar argumentos
      // Conforme spec, deve falhar rapidamente se configuração está ausente
      ConfigurationValidationService.validateAll();
    } catch (error) {
      if (error instanceof NotDownloadPathException) {
        console.error('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
        console.error(`${error.message} (${error.storageType}: ${error.missingVariable})`);
        process.exit(1);
      }
      // Re-throw outras exceções
      throw error;
    }
    
    // Valida argumentos
    if (args.length === 0) {
      console.error('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      console.error('Uso: node scripts/invoke.js <caminho-arquivo-mime>');
      process.exit(1);
    }

    const filePath = args[0];

    try {
      // Processa arquivo
      const result = await this.processFile(filePath);

      // Formata e exibe output
      const output = this.formatOutput(result);
      console.log(output);

      // Exit code baseado no resultado
      process.exit(result.success ? 0 : 1);
    } catch (error) {
      // Tratamento de erros não capturados
      // TODO: Implementar logging estruturado para debugging
      console.error('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
      console.error(error instanceof Error ? error.message : String(error));
      process.exit(1);
    }
  }
}
