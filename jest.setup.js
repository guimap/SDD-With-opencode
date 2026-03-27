/**
 * Jest setup file para garantir isolamento entre testes
 * Resolve problemas de dependência de estado relacionados a variáveis de ambiente
 */

// Load test defaults from .env.test (does NOT override vars already set)
const fs = require('fs');
const path = require('path');
const envTestPath = path.resolve(__dirname, '.env.test');
if (fs.existsSync(envTestPath)) {
  const lines = fs.readFileSync(envTestPath, 'utf8').split('\n');
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx === -1) continue;
    const key = trimmed.substring(0, eqIdx).trim();
    const value = trimmed.substring(eqIdx + 1).trim();
    // Only set if not already defined (don't override CI/shell env)
    if (process.env[key] === undefined) {
      process.env[key] = value;
    }
  }
}

// Preserva o estado original das variáveis de ambiente (after .env.test is loaded)
const originalEnv = { ...process.env };

// Antes de cada teste, preserva o estado atual
beforeEach(() => {
  // Salva o estado antes do teste
  global.__TEST_ENV_STATE__ = { ...process.env };
});

// Após cada teste, restaura completamente o estado das variáveis de ambiente
afterEach(() => {
  // Restaura o estado original do process.env
  Object.keys(process.env).forEach(key => {
    if (!(key in originalEnv)) {
      delete process.env[key];
    }
  });
  
  Object.keys(originalEnv).forEach(key => {
    process.env[key] = originalEnv[key];
  });
});

// Após todos os testes em uma suite, garante limpeza completa
afterAll(() => {
  // Restaura completamente o ambiente original
  process.env = { ...originalEnv };
});
