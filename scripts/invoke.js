#!/usr/bin/env node

/**
 * Script invoke.js para testar lambda localmente
 * 
 * Uso: node scripts/invoke.js <path-to-mime-file>
 * Exemplo: node scripts/invoke.js examples/email-with-pdf.mime
 */

const fs = require('fs');
const path = require('path');

// Importa TypeScript diretamente usando ts-node (para desenvolvimento)
// Em produção, usaria os arquivos compilados em dist/
require('ts-node/register');

const { EmailProcessorService } = require('../app/src/services/EmailProcessorService');

/**
 * Valida argumentos de linha de comando
 */
function validateArgs() {
  if (process.argv.length < 3) {
    console.error('Erro: Caminho do arquivo MIME não especificado');
    console.error('');
    console.error('Uso: node scripts/invoke.js <path-to-mime-file>');
    console.error('');
    console.error('Exemplos:');
    console.error('  node scripts/invoke.js examples/simple-email.mime');
    console.error('  node scripts/invoke.js examples/email-with-pdf.mime');
    console.error('  npm run invoke -- examples/email-with-pdf.mime');
    console.error('  npm run invoke:example');
    process.exit(1);
  }
}

/**
 * Valida e lê arquivo MIME
 */
function readMimeFile(filePath) {
  // Resolve caminho relativo
  const resolvedPath = path.resolve(process.cwd(), filePath);

  // Valida existência do arquivo
  if (!fs.existsSync(resolvedPath)) {
    console.error(`Erro: Arquivo não encontrado: ${filePath}`);
    console.error(`Caminho resolvido: ${resolvedPath}`);
    process.exit(1);
  }

  // Valida se é arquivo (não diretório)
  const stats = fs.statSync(resolvedPath);
  if (!stats.isFile()) {
    console.error(`Erro: O caminho especificado não é um arquivo: ${filePath}`);
    process.exit(1);
  }

  // Valida tamanho (10MB conforme spec)
  const maxSizeMB = 10;
  const maxSizeBytes = maxSizeMB * 1024 * 1024;
  if (stats.size > maxSizeBytes) {
    console.error(`Erro: Arquivo excede limite de ${maxSizeMB}MB`);
    console.error(`Tamanho: ${(stats.size / (1024 * 1024)).toFixed(2)}MB`);
    process.exit(1);
  }

  // Lê arquivo
  try {
    const content = fs.readFileSync(resolvedPath, 'utf8');
    return content;
  } catch (error) {
    console.error(`Erro ao ler arquivo: ${error.message}`);
    process.exit(1);
  }
}

/**
 * Formata resultado para output JSON
 */
function formatResult(result) {
  return JSON.stringify(result, null, 2);
}

/**
 * Função principal
 */
function main() {
  console.log('=== Lambda Email Processor - Local Invoke ===');
  console.log('');

  // Valida argumentos
  validateArgs();

  // Extrai caminho do arquivo
  const filePath = process.argv[2];
  console.log(`Processando arquivo: ${filePath}`);
  console.log('');

  // Lê arquivo MIME
  const mimeContent = readMimeFile(filePath);
  console.log(`Arquivo lido com sucesso (${mimeContent.length} bytes)`);
  console.log('');

  // Processa email
  console.log('Processando email...');
  console.log('');

  const processor = new EmailProcessorService();
  const result = processor.processWithResult(mimeContent);

  // Output JSON formatado
  console.log('=== Resultado ===');
  console.log(formatResult(result));
  console.log('');

  // Exit code baseado no sucesso
  if (result.success) {
    console.log('✓ Processamento concluído com sucesso');
    process.exit(0);
  } else {
    console.error('✗ Processamento falhou');
    process.exit(1);
  }
}

// Executa função principal
main();
