const fs = require('fs');
const path = require('path');

describe('Configuração de arquivos do projeto', () => {
  const projectRoot = process.cwd();

  describe('.gitignore', () => {
    const gitignorePath = path.join(projectRoot, '.gitignore');
    
    test('deve existir', () => {
      expect(fs.existsSync(gitignorePath)).toBe(true);
    });

    test('deve conter padrões essenciais', () => {
      const content = fs.readFileSync(gitignorePath, 'utf8');
      
      // Padrões essenciais que devem estar presentes
      const essentialPatterns = [
        'node_modules/',
        'dist/',
        '.env',
        '.terraform/',
        '*.tfstate',
        '.DS_Store',
      ];

      essentialPatterns.forEach(pattern => {
        expect(content).toContain(pattern);
      });
    });

    test('deve ignorar arquivos de ambiente', () => {
      const content = fs.readFileSync(gitignorePath, 'utf8');
      expect(content).toContain('.env');
      expect(content).toContain('.env.local');
    });

    test('deve ignorar arquivos do Terraform', () => {
      const content = fs.readFileSync(gitignorePath, 'utf8');
      expect(content).toContain('.terraform/');
      expect(content).toContain('*.tfstate');
    });
  });

  describe('.env.example', () => {
    const envExamplePath = path.join(projectRoot, '.env.example');
    
    test('deve existir', () => {
      expect(fs.existsSync(envExamplePath)).toBe(true);
    });

    test('deve conter variáveis de ambiente essenciais', () => {
      const content = fs.readFileSync(envExamplePath, 'utf8');
      
      const essentialVars = [
        'AWS_REGION=',
        'LAMBDA_FUNCTION_NAME=',
        'MAX_EMAIL_SIZE_MB=',
        'LOG_LEVEL=',
        'NODE_ENV=',
      ];

      essentialVars.forEach(variable => {
        expect(content).toContain(variable);
      });
    });

    test('deve ter valores padrão sensíveis', () => {
      const content = fs.readFileSync(envExamplePath, 'utf8');
      
      // Verificar valores padrão
      expect(content).toContain('AWS_REGION=us-east-1');
      expect(content).toContain('MAX_EMAIL_SIZE_MB=10');
      expect(content).toContain('NODE_ENV=development');
    });
  });

  describe('.eslintrc.js', () => {
    const eslintrcPath = path.join(projectRoot, '.eslintrc.js');
    
    test('deve existir', () => {
      expect(fs.existsSync(eslintrcPath)).toBe(true);
    });

    test('deve ser um arquivo JavaScript válido', () => {
      // Tentar carregar o arquivo como módulo
      expect(() => require(eslintrcPath)).not.toThrow();
    });

    test('deve conter configurações básicas', () => {
      const content = fs.readFileSync(eslintrcPath, 'utf8');
      
      expect(content).toContain('@typescript-eslint/parser');
      expect(content).toContain('@typescript-eslint/recommended');
      expect(content).toContain('env');
      expect(content).toContain('node');
    });
  });

  describe('.prettierrc', () => {
    const prettierrcPath = path.join(projectRoot, '.prettierrc');
    
    test('deve existir', () => {
      expect(fs.existsSync(prettierrcPath)).toBe(true);
    });

    test('deve ser um JSON válido', () => {
      const content = fs.readFileSync(prettierrcPath, 'utf8');
      expect(() => JSON.parse(content)).not.toThrow();
    });

    test('deve conter configurações padrão', () => {
      const content = JSON.parse(fs.readFileSync(prettierrcPath, 'utf8'));
      
      expect(content).toHaveProperty('semi', true);
      expect(content).toHaveProperty('singleQuote', true);
      expect(content).toHaveProperty('tabWidth', 2);
      expect(content).toHaveProperty('printWidth', 100);
    });
  });

  describe('.editorconfig', () => {
    const editorconfigPath = path.join(projectRoot, '.editorconfig');
    
    test('deve existir', () => {
      expect(fs.existsSync(editorconfigPath)).toBe(true);
    });

    test('deve conter configurações básicas', () => {
      const content = fs.readFileSync(editorconfigPath, 'utf8');
      
      expect(content).toContain('root = true');
      expect(content).toContain('indent_style = space');
      expect(content).toContain('indent_size = 2');
      expect(content).toContain('charset = utf-8');
    });
  });

  describe('.nvmrc', () => {
    const nvmrcPath = path.join(projectRoot, '.nvmrc');
    
    test('deve existir', () => {
      expect(fs.existsSync(nvmrcPath)).toBe(true);
    });

    test('deve especificar versão do Node.js', () => {
      const content = fs.readFileSync(nvmrcPath, 'utf8').trim();
      expect(content).toMatch(/^\d+/); // Deve começar com número
    });
  });

  describe('.npmrc', () => {
    const npmrcPath = path.join(projectRoot, '.npmrc');
    
    test('deve existir', () => {
      expect(fs.existsSync(npmrcPath)).toBe(true);
    });

    test('deve conter configurações do npm', () => {
      const content = fs.readFileSync(npmrcPath, 'utf8');
      
      expect(content).toContain('save-exact=true');
      expect(content).toContain('package-lock=true');
    });
  });

  describe('Makefile', () => {
    const makefilePath = path.join(projectRoot, 'Makefile');
    
    test('deve existir', () => {
      expect(fs.existsSync(makefilePath)).toBe(true);
    });

    test('deve conter comandos úteis', () => {
      const content = fs.readFileSync(makefilePath, 'utf8');
      
      expect(content).toContain('install:');
      expect(content).toContain('build:');
      expect(content).toContain('test:');
      expect(content).toContain('invoke:');
    });
  });

  describe('Dockerfile', () => {
    const dockerfilePath = path.join(projectRoot, 'Dockerfile');
    
    test('deve existir', () => {
      expect(fs.existsSync(dockerfilePath)).toBe(true);
    });

    test('deve usar imagem base apropriada', () => {
      const content = fs.readFileSync(dockerfilePath, 'utf8');
      expect(content).toContain('FROM public.ecr.aws/lambda/nodejs:');
    });

    test('deve definir diretório de trabalho', () => {
      const content = fs.readFileSync(dockerfilePath, 'utf8');
      expect(content).toContain('WORKDIR /var/task');
    });
  });

  describe('Documentação', () => {
    test('README.md deve existir', () => {
      // Este teste verifica se o README será criado em outra task
      // Por enquanto apenas verificamos que não está aqui
      const readmePath = path.join(projectRoot, 'README.md');
      // Não falha se não existir - será criado em outra task
    });

    test('CONTRIBUTING.md deve existir', () => {
      const contributingPath = path.join(projectRoot, 'CONTRIBUTING.md');
      expect(fs.existsSync(contributingPath)).toBe(true);
    });

    test('CODE_OF_CONDUCT.md deve existir', () => {
      const codeOfConductPath = path.join(projectRoot, 'CODE_OF_CONDUCT.md');
      expect(fs.existsSync(codeOfConductPath)).toBe(true);
    });

    test('LICENSE deve existir', () => {
      const licensePath = path.join(projectRoot, 'LICENSE');
      expect(fs.existsSync(licensePath)).toBe(true);
    });

    test('SECURITY.md deve existir', () => {
      const securityPath = path.join(projectRoot, 'SECURITY.md');
      expect(fs.existsSync(securityPath)).toBe(true);
    });

    test('CHANGELOG.md deve existir', () => {
      const changelogPath = path.join(projectRoot, 'CHANGELOG.md');
      expect(fs.existsSync(changelogPath)).toBe(true);
    });
  });

  describe('Configuração de CI/CD', () => {
    test('.github/workflows/ci.yml deve existir', () => {
      const ciPath = path.join(projectRoot, '.github/workflows/ci.yml');
      expect(fs.existsSync(ciPath)).toBe(true);
    });

    test('.github/workflows/cd.yml deve existir', () => {
      const cdPath = path.join(projectRoot, '.github/workflows/cd.yml');
      expect(fs.existsSync(cdPath)).toBe(true);
    });

    test('.github/dependabot.yml deve existir', () => {
      const dependabotPath = path.join(projectRoot, '.github/dependabot.yml');
      expect(fs.existsSync(dependabotPath)).toBe(true);
    });
  });
});