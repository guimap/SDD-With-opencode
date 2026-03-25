#!/usr/bin/env node

const fs = require('fs');
const path = require('path');

/**
 * Script CLI para invocar a lambda localmente
 * Uso: node scripts/invoke.js <path-to-mime-file>
 */

function main() {
  // Verificar argumentos
  if (process.argv.length < 3) {
    console.error('Uso: node scripts/invoke.js <path-to-mime-file>');
    process.exit(1);
  }

  const filePath = process.argv[2];
  const startTime = Date.now();

  try {
    // Verificar se arquivo existe
    if (!fs.existsSync(filePath)) {
      const error = {
        success: false,
        error: 'Arquivo não encontrado',
        details: `O arquivo ${filePath} não foi encontrado`,
        path: filePath
      };
      console.error(JSON.stringify(error, null, 2));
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
      console.error(JSON.stringify(error, null, 2));
      process.exit(1);
    }

    // Simular processamento
    // TODO: Integrar com EmailProcessorService quando implementado
    const result = processEmail(content, filePath);
    
    const processingTime = Date.now() - startTime;
    
    const output = {
      success: true,
      email: result,
      processingTime: `${processingTime}ms`,
      file: filePath
    };

    console.log(JSON.stringify(output, null, 2));
    process.exit(0);

  } catch (error) {
    const errorOutput = {
      success: false,
      error: 'Erro XPTO ocorrido, DEVEMOS lidar com exceção',
      details: error.message,
      path: filePath
    };
    console.error(JSON.stringify(errorOutput, null, 2));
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
    bodyPreview: body.substring(0, 100),
    attachmentCount: attachments.length,
    attachments: attachments,
    headers: headers
  };
}

// Executar
if (require.main === module) {
  main();
}

module.exports = { processEmail };
