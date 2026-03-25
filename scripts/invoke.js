#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

/**
 * Script CLI para invocar a lambda localmente
 * Uso: node scripts/invoke.js <path-to-mime-file> [--json-only]
 */

function main() {
  // Verificar argumentos
  const args = process.argv.slice(2);
  const jsonOnlyFlag = args.includes('--json-only');
  const filePath = args.find(arg => !arg.startsWith('--'));
  
  if (!filePath) {
    console.error('Erro: Caminho do arquivo MIME não especificado');
    console.error('Uso: node scripts/invoke.js <path-to-mime-file> [--json-only]');
    console.error('');
    console.error('Exemplos:');
    console.error('  node scripts/invoke.js examples/simple-email.mime');
    console.error('  node scripts/invoke.js examples/email-with-pdf.mime');
    process.exit(1);
  }

  const startTime = Date.now();

  try {
    // Verificar se arquivo existe
    if (!fs.existsSync(filePath)) {
      console.error('Erro: Arquivo não encontrado');
      console.error(`O arquivo ${filePath} não foi encontrado`);
      process.exit(1);
    }

    // Verificar se é um arquivo (não diretório)
    const stats = fs.statSync(filePath);
    if (stats.isDirectory()) {
      console.error('Erro: O caminho especificado não é um arquivo');
      console.error(`${filePath} é um diretório, não um arquivo`);
      process.exit(1);
    }

    // Verificar tamanho máximo (10MB)
    const maxSizeBytes = 10 * 1024 * 1024; // 10MB
    if (stats.size > maxSizeBytes) {
      console.error('Erro: Arquivo excede limite de 10MB');
      console.error(`Arquivo tem ${(stats.size / (1024 * 1024)).toFixed(1)}MB, limite é 10MB`);
      process.exit(1);
    }

    // Ler arquivo
    const content = fs.readFileSync(filePath, 'utf-8');

    // Validar que arquivo não está vazio
    if (!content || content.trim().length === 0) {
      const error = {
        success: false,
        error: 'Arquivo vazio',
        details: 'O arquivo MIME está vazio ou contém apenas espaços em branco',
        path: filePath
      };
      console.log(formatResult(error));
      process.exit(1);
    }

    // Mostrar progresso apenas se não for modo JSON-only
    if (!jsonOnlyFlag) {
      console.log(`Processando arquivo: ${filePath}`);
      console.log('=== Resultado ===');
    }

    // Processar email
    const emailResult = processEmail(content, filePath);
    const processingTime = Date.now() - startTime;

    const result = {
      success: true,
      email: emailResult,
      processingTime: processingTime, // Número, não string
      file: filePath
    };

    console.log(formatResult(result));
    process.exit(0);

  } catch (error) {
    const errorOutput = {
      success: false,
      error: 'Erro XPTO ocorrido, DEVEMOS lidar com exceção',
      details: error.message,
      path: filePath
    };
    console.log(formatResult(errorOutput));
    process.exit(1);
  }
}

/**
 * Processamento básico do email
 * @param {string} content - Conteúdo do arquivo MIME
 * @param {string} filePath - Caminho do arquivo
 * @returns {Object} Resultado do processamento
 */
function processEmail(content, filePath) {
  // Parse básico de headers
  const lines = content.split('\n');
  const headers = {};
  let bodyStartIndex = 0;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i].trim();
    if (line === '') {
      bodyStartIndex = i + 1;
      break;
    }

    const colonIndex = line.indexOf(':');
    if (colonIndex > 0) {
      const key = line.substring(0, colonIndex).trim();
      const value = line.substring(colonIndex + 1).trim();
      headers[key] = value;
    }
  }

  const body = lines.slice(bodyStartIndex).join('\n').trim();

  // Detectar attachments
  const attachments = [];
  const contentType = headers['Content-Type'] || '';

  if (contentType.includes('multipart')) {
    // Extrair boundary
    const boundaryMatch = contentType.match(/boundary="?([^";\s]+)"?/);
    if (boundaryMatch) {
      const boundary = boundaryMatch[1];
      const parts = content.split(`--${boundary}`);

      for (const part of parts) {
        if (part.includes('Content-Type: application/pdf')) {
          // Validar PDF
          const hasPdfSignature = part.includes('%PDF-');

          const filenameMatch = part.match(/filename="?([^";\n]+)"?/);
          const filename = filenameMatch ? filenameMatch[1] : 'unknown.pdf';

          attachments.push({
            filename: filename,
            contentType: 'application/pdf',
            valid: hasPdfSignature,
            size: part.length
          });
        }
      }
    }
  }

  return {
    from: headers['From'] || 'unknown',
    to: headers['To'] || 'unknown', 
    subject: headers['Subject'] || 'No subject',
    contentType: contentType || 'text/plain',
    body: body, // Campo obrigatório adicionado
    bodyPreview: body.substring(0, 100),
    attachmentCount: attachments.length,
    attachments: attachments,
    headers: headers
  };
}

/**
 * Função formatResult para garantir JSON formatado consistente
 * @param {Object} result - Resultado a ser formatado
 * @returns {string} JSON formatado com 2 espaços
 */
function formatResult(result) {
  return JSON.stringify(result, null, 2);
}

// Executar
if (require.main === module) {
  main();
}

module.exports = { processEmail, formatResult };
