#!/usr/bin/env node

/**
 * Script de invocação CLI para processar emails MIME
 * Usa o handler CLI com tratamento de erros padrão
 */

// Carrega o TypeScript runtime para executar código TS diretamente
require('ts-node/register');

// Importa e executa o handler CLI
const { CliHandler } = require('../app/src/handlers/cli');

// Extrai argumentos (remove node e script path)
const args = process.argv.slice(2);

// Executa o handler
CliHandler.main(args);
