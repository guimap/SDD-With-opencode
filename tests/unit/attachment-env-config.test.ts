/**
 * Testes unitários para configuração das variáveis de ambiente de attachments
 */

import * as fs from 'fs';
import * as path from 'path';

describe('Attachment Environment Variables Configuration', () => {
  const envExamplePath = path.join(__dirname, '../../.env.example');
  let envContent: string;

  beforeAll(() => {
    expect(fs.existsSync(envExamplePath)).toBe(true);
    envContent = fs.readFileSync(envExamplePath, 'utf8');
  });

  describe('Environment Variables in .env.example', () => {

    test('should include ATTACHMENT_SAVE_DIR variable with comment', () => {
      expect(envContent).toContain('ATTACHMENT_SAVE_DIR');
      expect(envContent).toMatch(/# ?.*local.*storage.*strategy/i);
      expect(envContent).toContain('ATTACHMENT_SAVE_DIR=/tmp/attachments');
    });

    test('should include ATTACHMENT_BUCKET variable with comment', () => {
      expect(envContent).toContain('ATTACHMENT_BUCKET');
      expect(envContent).toMatch(/# ?.*S3.*bucket.*attachment.*storage/i);
      expect(envContent).toContain('ATTACHMENT_BUCKET=my-email-attachments-bucket');
    });

    test('should include ATTACHMENT_PREFIX variable with comment', () => {
      expect(envContent).toContain('ATTACHMENT_PREFIX');
      expect(envContent).toMatch(/# ?.*S3.*prefix.*attachment.*storage/i);
      expect(envContent).toContain('ATTACHMENT_PREFIX=attachments/');
    });

    test('should include MAX_ATTACHMENT_SIZE_MB variable with default 10MB', () => {
      expect(envContent).toContain('MAX_ATTACHMENT_SIZE_MB=10');
      expect(envContent).toMatch(/# ?.*attachment.*size.*limit.*megabytes/i);
    });

    test('should have attachment variables in proper section', () => {
      // Deve haver uma seção específica para Attachment Settings
      expect(envContent).toMatch(/# ?Attachment.*Settings?/i);
    });
  });

  describe('Environment Variable Validation Logic', () => {
    test('should define required variables for local storage', () => {
      const requiredLocalVars = ['ATTACHMENT_SAVE_DIR'];
      
      // Testa se as variáveis obrigatórias para storage local estão definidas
      requiredLocalVars.forEach(varName => {
        expect(envContent).toContain(varName);
      });
    });

    test('should define required variables for S3 storage', () => {
      const requiredS3Vars = ['ATTACHMENT_BUCKET'];
      
      // Testa se as variáveis obrigatórias para storage S3 estão definidas
      requiredS3Vars.forEach(varName => {
        expect(envContent).toContain(varName);
      });
    });

    test('should have size limit variable with proper default', () => {
      // MAX_ATTACHMENT_SIZE_MB deve ter valor padrão de 10MB
      expect(envContent).toMatch(/MAX_ATTACHMENT_SIZE_MB=10$/m);
    });
  });

  describe('Variable Format and Documentation', () => {
    test('should have proper documentation format for each variable', () => {
      const lines = envContent.split('\n');
      const attachmentSection = lines.findIndex(line => 
        /# ?Attachment.*Settings?/i.test(line)
      );
      
      expect(attachmentSection).toBeGreaterThanOrEqual(0);
      
      // Verifica se cada variável tem documentação apropriada
      const variableLines = lines.slice(attachmentSection);
      
      expect(variableLines.some(line => 
        line.includes('ATTACHMENT_SAVE_DIR') && line.includes('=')
      )).toBe(true);
      
      expect(variableLines.some(line => 
        line.includes('ATTACHMENT_BUCKET') && line.includes('=')
      )).toBe(true);
      
      expect(variableLines.some(line => 
        line.includes('ATTACHMENT_PREFIX') && line.includes('=')
      )).toBe(true);
      
      expect(variableLines.some(line => 
        line.includes('MAX_ATTACHMENT_SIZE_MB=10')
      )).toBe(true);
    });

    test('should not have conflicting or duplicate variable definitions', () => {
      const attachmentVars = ['ATTACHMENT_SAVE_DIR', 'ATTACHMENT_BUCKET', 'ATTACHMENT_PREFIX', 'MAX_ATTACHMENT_SIZE_MB'];
      
      attachmentVars.forEach(varName => {
        const matches = envContent.match(new RegExp(`^${varName}=`, 'gm'));
        expect(matches?.length).toBeLessThanOrEqual(1);
      });
    });
  });
});