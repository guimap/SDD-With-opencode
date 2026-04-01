#!/usr/bin/env npx ts-node

/**
 * Script CLI para invocar o fluxo completo de processamento de emails localmente
 * 
 * Usa o EmailHandler.process() que executa o pipeline completo:
 * - ConfigurationValidationService (valida variáveis de ambiente)
 * - EmailProcessorService (orquestra o processamento)
 * - EmailParserService (parse MIME)
 * - PdfValidatorService (valida PDFs)
 * - AttachmentSavePipeline (salva attachments)
 * 
 * Uso: npx ts-node scripts/invoke.ts <path-to-mime-file> [--json-only]
 */

import { EmailHandler } from '../app/src/handlers/EmailHandler';

async function main(): Promise<void> {
  // Parse argumentos
  const args = process.argv.slice(2);
  const jsonOnlyFlag = args.includes('--json-only');
  const filePath = args.find(arg => !arg.startsWith('--'));

  if (!filePath) {
    console.error('Erro: Caminho do arquivo MIME não especificado');
    console.error('Uso: npx ts-node scripts/invoke.ts <path-to-mime-file> [--json-only]');
    console.error('');
    console.error('Exemplos:');
    console.error('  npx ts-node scripts/invoke.ts examples/simple-email.mime');
    console.error('  npx ts-node scripts/invoke.ts examples/email-with-pdf.mime');
    console.error('');
    console.error('Variáveis de ambiente necessárias:');
    console.error('  ATTACHMENT_SAVE_DIR - Diretório para salvar attachments (storage local)');
    console.error('  ATTACHMENT_BUCKET   - Bucket S3 (alternativa ao storage local)');
    process.exit(1);
  }

  // Mostrar progresso apenas se não for modo JSON-only
  if (!jsonOnlyFlag) {
    console.log(`Processando arquivo: ${filePath}`);
    console.log('=== Resultado ===');
  }

  try {
    // Usa o fluxo completo via EmailHandler
    const result = await EmailHandler.process({ filePath });

    // Formata saída
    const output = {
      success: result.success,
      ...(result.email && {
        email: {
          from: result.email.headers.from,
          to: result.email.headers.to,
          subject: result.email.headers.subject,
          contentType: result.email.headers['Content-Type'] || 'text/plain',
          bodyPreview: result.email.body?.substring(0, 100),
          attachmentCount: result.email.attachments?.length || 0,
          attachments: result.email.attachments?.map(att => ({
            filename: att.filename,
            contentType: att.mimeType,
            size: att.size,
            isValidPdf: att.isValidPdf,
            saved: att.saved,
            savedPath: att.savedPath
          }))
        }
      }),
      ...(result.attachmentSaveResult && {
        attachmentSaveResult: result.attachmentSaveResult
      }),
      ...(result.error && { error: result.error }),
      ...(result.details && { details: result.details }),
      processingTime: result.processingTime,
      file: filePath
    };

    console.log(JSON.stringify(output, null, 2));
    process.exit(result.success ? 0 : 1);

  } catch (error) {
    const errorOutput = {
      success: false,
      error: 'Erro XPTO ocorrido, DEVEMOS lidar com exceção',
      details: error instanceof Error ? error.message : String(error),
      path: filePath
    };
    console.log(JSON.stringify(errorOutput, null, 2));
    process.exit(1);
  }
}

// Executar
main();
