/**
 * Modelo representando um attachment de email
 */
export interface Attachment {
  /** Nome do arquivo */
  filename: string;
  /** Tipo MIME */
  mimeType: string;
  /** Conteúdo em base64 */
  content: string;
  /** Tamanho em bytes */
  size: number;
  /** Indica se é um PDF válido */
  isValidPdf: boolean;
  /** Detalhes da validação do PDF */
  validationDetails?: PdfValidationDetails;
  /** Indica se attachment foi salvo com sucesso */
  saved?: boolean;
  /** Caminho onde o attachment foi salvo */
  savedPath?: string;
  /** Resultado do salvamento */
  saveResult?: SaveResult;
}

/**
 * Resultado de operação de salvamento
 */
export interface SaveResult {
  success: boolean;
  filePath?: string;
  error?: string;
}

/**
 * Detalhes da validação do PDF
 */
export interface PdfValidationDetails {
  /** Assinatura PDF encontrada */
  hasPdfSignature: boolean;
  /** TODO: Validar mime type */
  mimeTypeValidated: boolean;
  /** TODO: Validar conteúdo PDF */
  contentValidated: boolean;
  /** Mensagens de validação */
  messages: string[];
}