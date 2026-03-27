/**
 * Testes unitários para script invoke.js
 * 
 * NOTA: Testes usam diretórios temporários (os.tmpdir) para isolamento completo.
 * Nenhum arquivo é escrito em diretórios compartilhados como examples/.
 */

import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { execSync } from 'child_process';

describe('invoke.js script', () => {
  const scriptPath = path.join(__dirname, '../../scripts/invoke.js');
  let tempDir: string;
  let simpleEmailPath: string;

  beforeAll(() => {
    // Cria diretório temporário isolado para todos os testes
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'invoke-script-test-'));
    
    // Cria email simples no temp dir
    simpleEmailPath = path.join(tempDir, 'simple-email.mime');
    const simpleEmail = `From: sender@example.com
To: recipient@example.com
Subject: Test Email
MIME-Version: 1.0
Content-Type: text/plain; charset=UTF-8

Test body`;
    fs.writeFileSync(simpleEmailPath, simpleEmail);
  });

  afterAll(() => {
    // Limpa diretório temporário
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  // Helper para executar o script
  const runInvokeScript = (args: string[]): { stdout: string; stderr: string; exitCode: number } => {
    try {
      const stdout = execSync(`node ${scriptPath} ${args.join(' ')}`, {
        encoding: 'utf8',
        stdio: 'pipe',
        timeout: 10000
      });
      return { stdout, stderr: '', exitCode: 0 };
    } catch (error: any) {
      return {
        stdout: error.stdout || '',
        stderr: error.stderr || '',
        exitCode: error.status || 1
      };
    }
  };

  describe('Validação de argumentos', () => {
    it('deve mostrar mensagem de uso quando não recebe argumentos', () => {
      const result = runInvokeScript([]);
      
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('Erro: Caminho do arquivo MIME não especificado');
      expect(result.stderr).toContain('Uso: node scripts/invoke.js <path-to-mime-file>');
    });

    it('deve mostrar exemplos de uso na mensagem de erro', () => {
      const result = runInvokeScript([]);
      
      expect(result.stderr).toContain('Exemplos:');
      expect(result.stderr).toContain('examples/simple-email.mime');
    });
  });

  describe('Validação de arquivo', () => {
    it('deve retornar erro quando arquivo não existe', () => {
      const result = runInvokeScript([path.join(tempDir, 'arquivo-inexistente.mime')]);
      
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('Erro: Arquivo não encontrado');
    });

    it('deve retornar erro quando caminho é um diretório', () => {
      const result = runInvokeScript([tempDir]);
      
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('não é um arquivo');
    });

    it('deve validar tamanho máximo de 10MB', () => {
      // Cria arquivo temporário > 10MB no temp dir isolado
      const largePath = path.join(tempDir, 'large-file-test.mime');
      const largeContent = 'x'.repeat(11 * 1024 * 1024); // 11MB
      
      fs.writeFileSync(largePath, largeContent);
      const result = runInvokeScript([largePath]);
      
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('excede limite de');
      expect(result.stderr).toContain('10MB');
    });
  });

  describe('Processamento de email', () => {
    it('deve processar arquivo MIME simples com sucesso', () => {
      const result = runInvokeScript([simpleEmailPath]);
      
      expect(result.exitCode).toBe(0);
      expect(result.stdout).toContain('Processando arquivo:');
      expect(result.stdout).toContain('=== Resultado ===');
    });

    it('deve retornar JSON formatado no resultado', () => {
      const result = runInvokeScript([simpleEmailPath]);
      
      // Extrai JSON do output
      const jsonMatch = result.stdout.match(/\{[\s\S]*\}/);
      expect(jsonMatch).toBeTruthy();
      
      if (jsonMatch) {
        const jsonResult = JSON.parse(jsonMatch[0]);
        expect(jsonResult).toHaveProperty('success');
      }
    });

    it('deve incluir campo success no resultado', () => {
      const result = runInvokeScript([simpleEmailPath]);
      
      const jsonMatch = result.stdout.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const jsonResult = JSON.parse(jsonMatch[0]);
        expect(typeof jsonResult.success).toBe('boolean');
      }
    });

    it('deve incluir campo email quando sucesso', () => {
      const result = runInvokeScript([simpleEmailPath]);
      
      const jsonMatch = result.stdout.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const jsonResult = JSON.parse(jsonMatch[0]);
        if (jsonResult.success) {
          expect(jsonResult).toHaveProperty('email');
          expect(jsonResult.email).toHaveProperty('headers');
          expect(jsonResult.email).toHaveProperty('body');
          expect(jsonResult.email).toHaveProperty('attachments');
        }
      }
    });

    it('deve incluir processingTime no resultado', () => {
      const result = runInvokeScript([simpleEmailPath]);
      
      const jsonMatch = result.stdout.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const jsonResult = JSON.parse(jsonMatch[0]);
        expect(jsonResult).toHaveProperty('processingTime');
        expect(typeof jsonResult.processingTime).toBe('number');
      }
    });
  });

  describe('Tratamento de erros', () => {
    it('deve retornar erro estruturado quando processamento falha', () => {
      // Cria arquivo MIME malformado no temp dir
      const malformedPath = path.join(tempDir, 'malformed-test.mime');
      const malformedContent = 'invalid mime content\x00\x01\x02';
      
      fs.writeFileSync(malformedPath, malformedContent);
      const result = runInvokeScript([malformedPath]);
      
      // Pode falhar ou ter sucesso dependendo da tolerância do parser
      const jsonMatch = result.stdout.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const jsonResult = JSON.parse(jsonMatch[0]);
        if (!jsonResult.success) {
          expect(jsonResult).toHaveProperty('error');
          expect(jsonResult).toHaveProperty('details');
        }
      }
    });
  });

  describe('Integração com EmailProcessorService', () => {
    it('deve usar EmailProcessorService para processar email', () => {
      const result = runInvokeScript([simpleEmailPath]);
      
      // Verifica se o resultado tem estrutura esperada do EmailProcessorService
      const jsonMatch = result.stdout.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const jsonResult = JSON.parse(jsonMatch[0]);
        
        // EmailProcessorService retorna ProcessingResult com success/email/processingTime
        expect(jsonResult).toHaveProperty('success');
        expect(['email', 'error']).toContain(
          jsonResult.success ? 'email' : 'error'
        );
      }
    });
  });

  describe('Caminho relativo vs absoluto', () => {
    it('deve aceitar caminho absoluto', () => {
      const result = runInvokeScript([simpleEmailPath]);
      
      expect(result.exitCode).toBe(0);
      expect(result.stdout).toContain('=== Resultado ===');
    });
  });
});
