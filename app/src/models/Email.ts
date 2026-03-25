import { Attachment } from './Attachment';

/**
 * Modelo representando um email processado
 */
export interface Email {
  /** Headers do email */
  headers: EmailHeaders;
  /** Corpo do email em texto plano */
  body: string;
  /** Attachments do email */
  attachments: Attachment[];
  /** Metadados do processamento */
  metadata: EmailMetadata;
}

/**
 * Headers básicos do email
 */
export interface EmailHeaders {
  from: string;
  to: string;
  subject: string;
  date?: string;
  [key: string]: string | undefined;
}

/**
 * Metadados do processamento do email
 */
export interface EmailMetadata {
  /** Tamanho total do email em bytes */
  size: number;
  /** Número total de attachments */
  attachmentCount: number;
  /** Número de attachments PDF */
  pdfCount: number;
  /** Timestamp do processamento */
  processedAt: Date;
  /** Duração do processamento em ms */
  processingTimeMs: number;
  /** Estatísticas extras de attachments (adicionadas pelo EmailParserService) */
  totalAttachments?: number;
  totalSize?: number;
  attachmentsByType?: Record<string, number>;
}