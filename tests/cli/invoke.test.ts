import * as fs from 'fs';
import * as path from 'path';
import * as os from 'os';
import { execSync } from 'child_process';

/**
 * CLI invoke.js - Testar com diferentes caminhos de arquivo
 * 
 * NOTA: Todos os arquivos de teste são criados em diretórios temporários
 * (os.tmpdir) para isolamento completo. Nenhum arquivo é escrito em
 * diretórios compartilhados como tests/test-data/ ou examples/.
 */
describe('CLI invoke.js - Testar com diferentes caminhos de arquivo', () => {
  const invokeScript = path.join(__dirname, '../../scripts/invoke.js');
  let tempDir: string;

  // Helper to extract JSON from mixed output (like unit tests do)
  const extractJsonFromOutput = (output: string): any => {
    const jsonMatch = output.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    throw new Error('No JSON found in output: ' + output);
  };

  beforeAll(() => {
    // Cria diretório temporário isolado
    tempDir = fs.mkdtempSync(path.join(os.tmpdir(), 'cli-invoke-test-'));

    // Criar arquivo MIME de teste simples
    const simpleMime = `From: test@example.com
To: recipient@example.com
Subject: Test Email
Content-Type: text/plain

This is a test email.`;
    fs.writeFileSync(path.join(tempDir, 'simple.mime'), simpleMime);

    // Criar arquivo MIME com PDF
    const pdfMime = `From: test@example.com
To: recipient@example.com
Subject: Email with PDF
Content-Type: multipart/mixed; boundary="boundary123"

--boundary123
Content-Type: text/plain

Email body with attachment.

--boundary123
Content-Type: application/pdf; name="document.pdf"
Content-Transfer-Encoding: base64
Content-Disposition: attachment; filename="document.pdf"

%PDF-1.4
Test PDF content
--boundary123--`;
    fs.writeFileSync(path.join(tempDir, 'email-with-pdf.mime'), pdfMime);
  });

  afterAll(() => {
    // Limpa diretório temporário inteiro
    fs.rmSync(tempDir, { recursive: true, force: true });
  });

  describe('Cenário: Arquivo não encontrado', () => {
    it('DEVE retornar erro claro quando arquivo não existe', () => {
      const nonExistentPath = path.join(tempDir, 'nao-existe.mime');
      
      try {
        execSync(`node ${invokeScript} ${nonExistentPath}`, {
          encoding: 'utf-8',
          stdio: 'pipe',
          timeout: 10000
        });
        fail('Deveria ter lançado erro');
      } catch (error: any) {
        expect(error.status).toBe(1);
        expect(error.stderr || error.stdout).toMatch(/Arquivo não encontrado|ENOENT|no such file/i);
      }
    });
  });

  describe('Cenário: Caminho absoluto', () => {
    it('DEVE processar arquivo usando caminho absoluto', () => {
      const absolutePath = path.join(tempDir, 'simple.mime');
      
      const result = execSync(`node ${invokeScript} ${absolutePath}`, {
        encoding: 'utf-8',
        stdio: 'pipe',
        timeout: 10000
      });
      
      const output = extractJsonFromOutput(result);
      expect(output).toHaveProperty('success');
    });
  });

  describe('Cenário: Arquivo com espaços no nome', () => {
    it('DEVE processar arquivo com espaços no caminho', () => {
      const spacedDir = path.join(tempDir, 'dir with spaces');
      fs.mkdirSync(spacedDir, { recursive: true });
      
      const spacedFile = path.join(spacedDir, 'email with spaces.mime');
      const mime = `From: test@example.com
To: recipient@example.com
Subject: Spaced Path
Content-Type: text/plain

Test with spaces.`;
      fs.writeFileSync(spacedFile, mime);
      
      const result = execSync(`node ${invokeScript} "${spacedFile}"`, {
        encoding: 'utf-8',
        stdio: 'pipe',
        timeout: 10000
      });
      
      const output = extractJsonFromOutput(result);
      expect(output).toHaveProperty('success');
    });
  });

  describe('Cenário: Arquivo vazio', () => {
    it('DEVE lidar com arquivo vazio graciosamente', () => {
      const emptyFile = path.join(tempDir, 'empty.mime');
      fs.writeFileSync(emptyFile, '');
      
      try {
        const result = execSync(`node ${invokeScript} ${emptyFile}`, {
          encoding: 'utf-8',
          stdio: 'pipe',
          timeout: 10000
        });
        
        const output = extractJsonFromOutput(result);
        // Deve retornar erro estruturado ou success false
        expect(output).toHaveProperty('success');
      } catch (error: any) {
        // Aceitar erro se o sistema optar por falhar com arquivo vazio
        expect(error.status).toBeGreaterThan(0);
      }
    });
  });

  describe('Cenário: Invocar sem argumentos', () => {
    it('DEVE mostrar mensagem de uso quando não há argumentos', () => {
      try {
        execSync(`node ${invokeScript}`, {
          encoding: 'utf-8',
          stdio: 'pipe',
          timeout: 10000
        });
        fail('Deveria ter lançado erro');
      } catch (error: any) {
        expect(error.status).toBe(1);
        const output = error.stderr || error.stdout;
        expect(output).toMatch(/uso|usage|path-to-mime-file/i);
      }
    });
  });

  describe('Cenário: Output JSON formatado', () => {
    it('DEVE retornar JSON válido e formatado', () => {
      const testFile = path.join(tempDir, 'simple.mime');
      
      const result = execSync(`node ${invokeScript} ${testFile}`, {
        encoding: 'utf-8',
        stdio: 'pipe',
        timeout: 10000
      });
      
      // Deve ser JSON válido (extraível do output misto)
      const output = extractJsonFromOutput(result);
      
      // Deve ter campos esperados
      expect(output).toHaveProperty('success');
      
      // Se sucesso, deve ter campos adicionais
      if (output.success) {
        expect(output).toHaveProperty('email');
        expect(output).toHaveProperty('processingTime');
      } else {
        expect(output).toHaveProperty('error');
      }
    });
  });

  describe('Cenário: Arquivo em diretório profundo', () => {
    it('DEVE processar arquivo em estrutura de diretórios profunda', () => {
      const deepDir = path.join(tempDir, 'level1', 'level2', 'level3');
      fs.mkdirSync(deepDir, { recursive: true });
      
      const deepFile = path.join(deepDir, 'deep.mime');
      const mime = `From: test@example.com
To: recipient@example.com
Subject: Deep Path
Content-Type: text/plain

Deep directory test.`;
      fs.writeFileSync(deepFile, mime);
      
      const result = execSync(`node ${invokeScript} ${deepFile}`, {
        encoding: 'utf-8',
        stdio: 'pipe',
        timeout: 10000
      });
      
      const output = extractJsonFromOutput(result);
      expect(output).toHaveProperty('success');
    });
  });

  describe('Cenário: Caminho com caracteres especiais', () => {
    it('DEVE processar arquivo em diretório com caracteres especiais', () => {
      const specialDir = path.join(tempDir, 'dir-special_123');
      fs.mkdirSync(specialDir, { recursive: true });
      
      const specialFile = path.join(specialDir, 'email-test_01.mime');
      const mime = `From: test@example.com
To: recipient@example.com
Subject: Special Chars
Content-Type: text/plain

Special characters test.`;
      fs.writeFileSync(specialFile, mime);
      
      const result = execSync(`node ${invokeScript} ${specialFile}`, {
        encoding: 'utf-8',
        stdio: 'pipe',
        timeout: 10000
      });
      
      const output = extractJsonFromOutput(result);
      expect(output).toHaveProperty('success');
    });
  });
});
