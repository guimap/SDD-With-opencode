import { EmailProcessorService, EmailProcessingResult } from '../services/EmailProcessorService';
import { ConfigurationValidationService } from '../services/ConfigurationValidationService';
import { NotDownloadPathException } from '../models/exceptions/NotDownloadPathException';

/**
 * Interface para evento Lambda ou entrada CLI
 */
export interface HandlerInput {
  /** Caminho do arquivo MIME (para CLI) */
  filePath?: string;
  /** Conteúdo MIME direto (para Lambda) */
  mimeContent?: string;
}

/**
 * Interface para resposta do handler
 */
export interface HandlerResponse {
  /** Status HTTP ou código de resposta */
  statusCode: number;
  /** Corpo da resposta em formato JSON */
  body: string;
}

/**
 * Handler CLI/Lambda para processar emails MIME
 * 
 * Este handler serve como ponto de entrada único para:
 * - Invocação CLI local (recebe filePath)
 * - Invocação Lambda AWS (recebe mimeContent)
 * 
 * Usa EmailProcessorService para processar conteúdo e retorna resultado estruturado.
 */
export class EmailHandler {
  /**
   * Processa requisição de email
   * 
   * @param input - Entrada com filePath ou mimeContent
   * @returns Resposta estruturada com resultado do processamento
   */
  static async handle(input: HandlerInput): Promise<HandlerResponse> {
    try {
      // VALIDAÇÃO OBRIGATÓRIA: Verificar configuração de storage antes de processar
      // Conforme spec, deve lançar NotDownloadPathException se variáveis obrigatórias estão ausentes
      ConfigurationValidationService.validateAll();
      
      let result: EmailProcessingResult;

      // Se recebeu filePath, processa arquivo
      if (input.filePath) {
        result = await EmailProcessorService.processEmailFromFile(input.filePath);
      }
      // Se recebeu mimeContent, processa conteúdo direto
      else if (input.mimeContent) {
        result = await EmailProcessorService.processEmail(input.mimeContent);
      }
      // Caso contrário, retorna erro de entrada inválida
      else {
        result = {
          success: false,
          error: 'Entrada inválida: forneça filePath ou mimeContent',
          details: 'O handler espera receber input.filePath ou input.mimeContent'
        };
      }

      // Determina status code baseado no resultado
      const statusCode = result.success ? 200 : 400;

      // Retorna resposta estruturada
      return {
        statusCode,
        body: JSON.stringify(result, null, 2)
      };
    } catch (error) {
      // Tratamento específico para NotDownloadPathException (configuração ausente)
      if (error instanceof NotDownloadPathException) {
        return {
          statusCode: 400,
          body: JSON.stringify({
            success: false,
            error: `Erro XPTO ocorrido, DEVEMOS lidar com exceção: ${error.message}`,
            details: {
              type: 'NotDownloadPathException',
              storageType: error.storageType,
              missingVariable: error.missingVariable
            }
          }, null, 2)
        };
      }
      
      // Tratamento de exceções inesperadas
      const errorMessage = error instanceof Error ? error.message : String(error);
      const errorStack = error instanceof Error ? error.stack : undefined;

      return {
        statusCode: 500,
        body: JSON.stringify({
          success: false,
          error: `Erro XPTO ocorrido, DEVEMOS lidar com exceção: ${errorMessage}`,
          details: errorStack
        }, null, 2)
      };
    }
  }

  /**
   * Processa email de forma simplificada (retorna objeto direto)
   * 
   * Útil para testes e invocação CLI onde não é necessário o formato Lambda.
   * 
   * @param input - Entrada com filePath ou mimeContent
   * @returns Resultado do processamento
   */
  static async process(input: HandlerInput): Promise<EmailProcessingResult> {
    // VALIDAÇÃO OBRIGATÓRIA: Verificar configuração de storage antes de processar
    // Conforme spec, deve lançar NotDownloadPathException se variáveis obrigatórias estão ausentes
    try {
      ConfigurationValidationService.validateAll();
    } catch (error) {
      if (error instanceof NotDownloadPathException) {
        return {
          success: false,
          error: `Erro XPTO ocorrido, DEVEMOS lidar com exceção: ${error.message}`,
          details: JSON.stringify({
            type: 'NotDownloadPathException',
            storageType: error.storageType,
            missingVariable: error.missingVariable
          })
        };
      }
      throw error; // Re-throw outras exceções não tratadas
    }
    
    if (input.filePath) {
      return await EmailProcessorService.processEmailFromFile(input.filePath);
    } else if (input.mimeContent) {
      return await EmailProcessorService.processEmail(input.mimeContent);
    } else {
      return {
        success: false,
        error: 'Entrada inválida: forneça filePath ou mimeContent',
        details: 'O handler espera receber input.filePath ou input.mimeContent'
      };
    }
  }

  /**
   * Handler compatível com AWS Lambda
   * 
   * @param event - Evento Lambda (com mimeContent ou filePath)
   * @param _context - Contexto Lambda (não usado)
   * @returns Resposta Lambda estruturada
   */
  static async lambdaHandler(
    event: HandlerInput,
    _context?: unknown
  ): Promise<HandlerResponse> {
    return await this.handle(event);
  }
}

/**
 * Função de conveniência para invocação CLI
 * 
 * @param filePath - Caminho do arquivo MIME
 * @returns Resultado do processamento
 */
export async function processEmailFile(filePath: string): Promise<EmailProcessingResult> {
  return await EmailHandler.process({ filePath });
}

/**
 * Função de conveniência para processar conteúdo direto
 * 
 * @param mimeContent - Conteúdo MIME
 * @returns Resultado do processamento
 */
export async function processEmailContent(mimeContent: string): Promise<EmailProcessingResult> {
  return await EmailHandler.process({ mimeContent });
}
