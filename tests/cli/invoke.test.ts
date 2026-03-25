import * as fs from 'fs';
import * as path from 'path';
import { execSync } from 'child_process';

describe('CLI invoke.js - Testar com diferentes caminhos de arquivo', () => {
  const invokeScript = path.join(__dirname, '../../scripts/invoke.js');
  const examplesDir = path.join(__dirname, '../../examples');
  const testDataDir = path.join(__dirname, '../test-data');

  // Helper to extract JSON from mixed output (like unit tests do)
  const extractJsonFromOutput = (output: string): any => {
    const jsonMatch = output.match(/\{[\s\S]*\}/);
    if (jsonMatch) {
      return JSON.parse(jsonMatch[0]);
    }
    throw new Error('No JSON found in output: ' + output);
  };

  beforeAll(() => {
    // Garantir que o diretório de test-data existe
    if (!fs.existsSync(testDataDir)) {
      fs.mkdirSync(testDataDir, { recursive: true });
    }

    // Criar arquivo MIME de teste simples
    const simpleMime = `From: test@example.com
To: recipient@example.com
Subject: Test Email
Content-Type: text/plain

This is a test email.`;
    fs.writeFileSync(path.join(testDataDir, 'simple.mime'), simpleMime);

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
    fs.writeFileSync(path.join(testDataDir, 'email-with-pdf.mime'), pdfMime);
  });

  afterAll(() => {
    // Limpar arquivos de teste
    if (fs.existsSync(testDataDir)) {
      fs.rmSync(testDataDir, { recursive: true, force: true });
    }
  });

  describe('Cenário: Arquivo não encontrado', () => {
    it('DEVE retornar erro claro quando arquivo não existe', () => {
      const nonExistentPath = path.join(testDataDir, 'nao-existe.mime');
      
      try {
        execSync(`node ${invokeScript} ${nonExistentPath}`, {
          encoding: 'utf-8',
          stdio: 'pipe'
        });
        fail('Deveria ter lançado erro');
      } catch (error: any) {
        expect(error.status).toBe(1);
        expect(error.stderr || error.stdout).toMatch(/Arquivo não encontrado|ENOENT|no such file/i);
      }
    });
  });

  describe('Cenário: Caminho relativo', () => {
    it('DEVE processar arquivo usando caminho relativo', () => {
      const relativeDir = path.join(testDataDir, 'subdir');
      if (!fs.existsSync(relativeDir)) {
        fs.mkdirSync(relativeDir, { recursive: true });
      }
      
      const relativeMime = `From: test@example.com
To: recipient@example.com
Subject: Relative Path Test
Content-Type: text/plain

Relative path test.`;
      fs.writeFileSync(path.join(relativeDir, 'relative.mime'), relativeMime);
      
      // Executar do diretório da worktree
      const result = execSync(`node ${invokeScript} tests/test-data/subdir/relative.mime`, {
        encoding: 'utf-8',
        cwd: path.join(__dirname, '../../'),
        stdio: 'pipe'
      });
      
      const output = extractJsonFromOutput(result);
      expect(output).toHaveProperty('success');
      
      // Limpar
      fs.rmSync(relativeDir, { recursive: true, force: true });
    });
  });

  describe('Cenário: Caminho absoluto', () => {
    it('DEVE processar arquivo usando caminho absoluto', () => {
      const absolutePath = path.join(testDataDir, 'simple.mime');
      
      const result = execSync(`node ${invokeScript} ${absolutePath}`, {
        encoding: 'utf-8',
        stdio: 'pipe'
      });
      
      const output = extractJsonFromOutput(result);
      expect(output).toHaveProperty('success');
    });
  });

  describe('Cenário: Arquivo com espaços no nome', () => {
    it('DEVE processar arquivo com espaços no caminho', () => {
      const spacedDir = path.join(testDataDir, 'dir with spaces');
      if (!fs.existsSync(spacedDir)) {
        fs.mkdirSync(spacedDir, { recursive: true });
      }
      
      const spacedFile = path.join(spacedDir, 'email with spaces.mime');
      const mime = `From: test@example.com
To: recipient@example.com
Subject: Spaced Path
Content-Type: text/plain

Test with spaces.`;
      fs.writeFileSync(spacedFile, mime);
      
      const result = execSync(`node ${invokeScript} "${spacedFile}"`, {
        encoding: 'utf-8',
        stdio: 'pipe'
      });
      
      const output = extractJsonFromOutput(result);
      expect(output).toHaveProperty('success');
      
      // Limpar
      fs.rmSync(spacedDir, { recursive: true, force: true });
    });
  });

  describe('Cenário: Arquivo vazio', () => {
    it('DEVE lidar com arquivo vazio graciosamente', () => {
      const emptyFile = path.join(testDataDir, 'empty.mime');
      fs.writeFileSync(emptyFile, '');
      
      try {
        const result = execSync(`node ${invokeScript} ${emptyFile}`, {
          encoding: 'utf-8',
          stdio: 'pipe'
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

  describe('Cenário: Múltiplos arquivos do diretório examples', () => {
    it.skip('DEVE processar simple-email.mime do examples', () => {
      const simpleExample = path.join(examplesDir, 'simple-email.mime');
      
      // Skip se arquivo não existe ainda
      if (!fs.existsSync(simpleExample)) {
        return;
      }
      
      const result = execSync(`node ${invokeScript} ${simpleExample}`, {
        encoding: 'utf-8',
        stdio: 'pipe'
      });
      
      const output = extractJsonFromOutput(result);
      expect(output).toHaveProperty('success');
    });

    it.skip('DEVE processar email-with-pdf.mime do examples', () => {
      const pdfExample = path.join(examplesDir, 'email-with-pdf.mime');
      
      // Skip se arquivo não existe ainda
      if (!fs.existsSync(pdfExample)) {
        return;
      }
      
      const result = execSync(`node ${invokeScript} ${pdfExample}`, {
        encoding: 'utf-8',
        stdio: 'pipe'
      });
      
      const output = extractJsonFromOutput(result);
      expect(output).toHaveProperty('success');
    });

    it.skip('DEVE processar malformed-email.mime do examples', () => {
      const malformedExample = path.join(examplesDir, 'malformed-email.mime');
      
      // Skip se arquivo não existe ainda
      if (!fs.existsSync(malformedExample)) {
        return;
      }
      
      try {
        const result = execSync(`node ${invokeScript} ${malformedExample}`, {
          encoding: 'utf-8',
          stdio: 'pipe'
        });
        
        const output = extractJsonFromOutput(result);
        expect(output).toHaveProperty('success');
        expect(output.success).toBe(false);
        expect(output).toHaveProperty('error');
      } catch (error: any) {
        // Aceitar se o sistema retornar erro ao invés de JSON
        expect(error.status).toBeGreaterThan(0);
      }
    });
  });

  describe('Cenário: Invocar sem argumentos', () => {
    it('DEVE mostrar mensagem de uso quando não há argumentos', () => {
      try {
        execSync(`node ${invokeScript}`, {
          encoding: 'utf-8',
          stdio: 'pipe'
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
      const testFile = path.join(testDataDir, 'simple.mime');
      
      const result = execSync(`node ${invokeScript} ${testFile}`, {
        encoding: 'utf-8',
        stdio: 'pipe'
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
      const deepDir = path.join(testDataDir, 'level1', 'level2', 'level3');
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
        stdio: 'pipe'
      });
      
      const output = extractJsonFromOutput(result);
      expect(output).toHaveProperty('success');
      
      // Limpar
      fs.rmSync(path.join(testDataDir, 'level1'), { recursive: true, force: true });
    });
  });

  describe('Cenário: Caminho com caracteres especiais', () => {
    it('DEVE processar arquivo em diretório com caracteres especiais', () => {
      const specialDir = path.join(testDataDir, 'dir-special_123');
      if (!fs.existsSync(specialDir)) {
        fs.mkdirSync(specialDir, { recursive: true });
      }
      
      const specialFile = path.join(specialDir, 'email-test_01.mime');
      const mime = `From: test@example.com
To: recipient@example.com
Subject: Special Chars
Content-Type: text/plain

Special characters test.`;
      fs.writeFileSync(specialFile, mime);
      
      const result = execSync(`node ${invokeScript} ${specialFile}`, {
        encoding: 'utf-8',
        stdio: 'pipe'
      });
      
      const output = extractJsonFromOutput(result);
      expect(output).toHaveProperty('success');
      
      // Limpar
      fs.rmSync(specialDir, { recursive: true, force: true });
    });
  });
});
