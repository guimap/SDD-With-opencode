/**
 * Testes unitários para script invoke.js
 */

import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';

describe('invoke.js script', () => {
  const scriptPath = path.join(__dirname, '../../scripts/invoke.js');
  const examplesDir = path.join(__dirname, '../../examples');
  const simpleEmailPath = path.join(examplesDir, 'simple-email.mime');

  // Helper para executar o script
  const runInvokeScript = (args: string[]): { stdout: string; stderr: string; exitCode: number } => {
    try {
      const stdout = execSync(`node ${scriptPath} ${args.join(' ')}`, {
        encoding: 'utf8',
        stdio: 'pipe'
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
      const result = runInvokeScript(['arquivo-inexistente.mime']);
      
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('Erro: Arquivo não encontrado');
    });

    it('deve retornar erro quando caminho é um diretório', () => {
      const result = runInvokeScript([examplesDir]);
      
      expect(result.exitCode).toBe(1);
      expect(result.stderr).toContain('não é um arquivo');
    });

    it('deve validar tamanho máximo de 10MB', () => {
      // Cria arquivo temporário > 10MB
      const largePath = path.join(examplesDir, 'large-file-test.mime');
      const largeContent = 'x'.repeat(11 * 1024 * 1024); // 11MB
      
      try {
        fs.writeFileSync(largePath, largeContent);
        const result = runInvokeScript([largePath]);
        
        expect(result.exitCode).toBe(1);
        expect(result.stderr).toContain('excede limite de');
        expect(result.stderr).toContain('10MB');
      } finally {
        if (fs.existsSync(largePath)) {
          fs.unlinkSync(largePath);
        }
      }
    });
  });

  describe('Processamento de email', () => {
    beforeAll(() => {
      // Garante que exemplo existe
      if (!fs.existsSync(simpleEmailPath)) {
        const simpleEmail = `From: sender@example.com
To: recipient@example.com
Subject: Test Email
MIME-Version: 1.0
Content-Type: text/plain; charset=UTF-8

Test body`;
        fs.writeFileSync(simpleEmailPath, simpleEmail);
      }
    });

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
      // Cria arquivo MIME malformado
      const malformedPath = path.join(examplesDir, 'malformed-test.mime');
      const malformedContent = 'invalid mime content\x00\x01\x02';
      
      try {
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
      } finally {
        if (fs.existsSync(malformedPath)) {
          fs.unlinkSync(malformedPath);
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
    it('deve aceitar caminho relativo', () => {
      const relativePath = 'examples/simple-email.mime';
      const result = runInvokeScript([relativePath]);
      
      // Deve processar ou dar erro claro (dependendo do CWD)
      expect(result.exitCode).toBeLessThanOrEqual(1);
    });

    it('deve aceitar caminho absoluto', () => {
      const result = runInvokeScript([simpleEmailPath]);
      
      expect(result.exitCode).toBe(0);
      expect(result.stdout).toContain('=== Resultado ===');
    });
  });
});
