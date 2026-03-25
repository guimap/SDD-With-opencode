import { Email } from '../models/Email';
import { Attachment } from '../models/Attachment';
import { EmailParserService } from './EmailParserService';
import { PdfValidatorService } from './PdfValidatorService';

/**
 * Interface para resultado do processamento
 */
export interface EmailProcessingResult {
  email: Email;
  success: boolean;
  errors: string[];
  warnings: string[];
}

/**
 * Serviço orquestrador para processamento completo de emails
 * 
 * Coordena EmailParserService e PdfValidatorService para:
 * 1. Validar e parsear o email MIME
 * 2. Validar attachments PDF encontrados
 * 3. Consolidar resultado do processamento
 */
export class EmailProcessorService {
  private pdfValidator: PdfValidatorService;

  constructor() {
    this.pdfValidator = new PdfValidatorService();
  }

  /**
   * Processa um email MIME completo
   * 
   * Fluxo de processamento:
   * 1. Valida tamanho e encoding do email
   * 2. Parseia email usando EmailParserService
   * 3. Valida todos os attachments PDF usando PdfValidatorService
   * 4. Retorna resultado consolidado com erros e warnings
   * 
   * @param mimeContent Conteúdo MIME raw do email
   * @returns Resultado do processamento com email parseado e status
   */
  process(mimeContent: string): EmailProcessingResult {
    const errors: string[] = [];
    const warnings: string[] = [];

    try {
      // Fase 1: Validação inicial e parsing
      const email = this.parseEmail(mimeContent, errors, warnings);
      
      // Fase 2: Validação de PDFs
      this.validatePdfAttachments(email, errors, warnings);

      // Fase 3: Consolidação do resultado
      const success = errors.length === 0;
      
      return {
        email,
        success,
        errors,
        warnings
      };
    } catch (error) {
      // Captura qualquer exceção não tratada
      const errorMessage = error instanceof Error ? error.message : String(error);
      errors.push(errorMessage);
      
      // Retorna resultado de falha
      return {
        email: this.createEmptyEmail(),
        success: false,
        errors,
        warnings
      };
    }
  }

  /**
   * Fase 1: Parseia o email com validações básicas
   * 
   * @param mimeContent Conteúdo MIME
   * @param errors Array de erros (modificado in-place)
   * @param warnings Array de warnings (modificado in-place)
   * @returns Email parseado
   */
  private parseEmail(
    mimeContent: string,
    errors: string[],
    warnings: string[]
  ): Email {
    try {
      // Valida tamanho do email (limite 10MB conforme spec)
      EmailParserService.validateSize(mimeContent);
      
      // Valida encoding UTF-8
      EmailParserService.validateEncoding(mimeContent);
      
      // Parseia email
      const email = EmailParserService.parse(mimeContent);
      
      // Adiciona warning se não houver attachments
      if (email.attachments.length === 0) {
        warnings.push('Nenhum attachment encontrado no email');
      }
      
      return email;
    } catch (error) {
      // Registra erro e re-lança
      const errorMessage = error instanceof Error ? error.message : String(error);
      errors.push(`Erro no parsing do email: ${errorMessage}`);
      throw error;
    }
  }

  /**
   * Fase 2: Valida todos os attachments PDF encontrados
   * 
   * @param email Email com attachments
   * @param errors Array de erros (modificado in-place)
   * @param warnings Array de warnings (modificado in-place)
   */
  private validatePdfAttachments(
    email: Email,
    errors: string[],
    warnings: string[]
  ): void {
    // Filtra apenas attachments que parecem ser PDF (por mime type)
    const pdfAttachments = email.attachments.filter(att => 
      this.isPotentialPdf(att)
    );

    if (pdfAttachments.length === 0) {
      warnings.push('Nenhum attachment PDF encontrado para validação');
      return;
    }

    // Valida cada PDF
    let validPdfCount = 0;
    for (const attachment of pdfAttachments) {
      try {
        const validationDetails = this.pdfValidator.validate(attachment);
        
        // Verifica se o PDF passou nas validações
        if (attachment.isValidPdf) {
          validPdfCount++;
        } else {
          // Adiciona warning para PDFs inválidos
          warnings.push(
            `PDF inválido: ${attachment.filename} - ${validationDetails.messages.join(', ')}`
          );
        }
      } catch (error) {
        // Erro na validação do PDF
        const errorMessage = error instanceof Error ? error.message : String(error);
        errors.push(
          `Erro ao validar PDF ${attachment.filename}: ${errorMessage}`
        );
      }
    }

    // Adiciona informação sobre PDFs validados
    if (validPdfCount > 0) {
      warnings.push(
        `${validPdfCount} de ${pdfAttachments.length} PDFs validados com sucesso`
      );
    }
  }

  /**
   * Verifica se um attachment pode ser um PDF baseado no mime type
   * 
   * @param attachment Attachment a verificar
   * @returns true se o mime type indica PDF
   */
  private isPotentialPdf(attachment: Attachment): boolean {
    const mimeType = attachment.mimeType.toLowerCase();
    return mimeType.includes('pdf') || 
           mimeType === 'application/pdf' ||
           mimeType === 'application/x-pdf';
  }

  /**
   * Cria um email vazio para casos de erro total
   * 
   * @returns Email vazio com estrutura válida
   */
  private createEmptyEmail(): Email {
    return {
      headers: {
        from: '',
        to: '',
        subject: ''
      },
      body: '',
      attachments: [],
      metadata: {
        size: 0,
        attachmentCount: 0,
        pdfCount: 0,
        processedAt: new Date(),
        processingTimeMs: 0
      }
    };
  }

  /**
   * Processa email e retorna apenas o objeto Email
   * Lança exceção em caso de erro
   * 
   * @param mimeContent Conteúdo MIME raw
   * @returns Email processado
   * @throws Error se o processamento falhar
   */
  processOrThrow(mimeContent: string): Email {
    const result = this.process(mimeContent);
    
    if (!result.success) {
      throw new Error(
        `Erro XPTO ocorrido, DEVEMOS lidar com exceção: ${result.errors.join('; ')}`
      );
    }
    
    return result.email;
  }

  /**
   * Versão simplificada que apenas parseia e valida PDFs
   * Retorna email com PDFs validados
   * 
   * @param mimeContent Conteúdo MIME raw
   * @returns Email com attachments PDF validados
   */
  processWithValidation(mimeContent: string): Email {
    // Parseia email com validações
    const email = EmailParserService.parseWithValidation(mimeContent);
    
    // Valida attachments PDF
    const errors: string[] = [];
    const warnings: string[] = [];
    this.validatePdfAttachments(email, errors, warnings);
    
    return email;
  }
}
