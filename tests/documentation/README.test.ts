import * as fs from 'fs';
import * as path from 'path';

describe('README.md - Build e Deploy Documentation', () => {
  let readmeContent: string;

  beforeAll(() => {
    const readmePath = path.join(__dirname, '../../README.md');
    readmeContent = fs.readFileSync(readmePath, 'utf-8');
  });

  describe('Seção Build e Deploy existe', () => {
    it('deve conter a seção "Build e Deploy"', () => {
      expect(readmeContent).toContain('## 🔧 Build e Deploy');
    });

    it('não deve conter mais a nota de Task 9.4 pendente', () => {
      expect(readmeContent).not.toContain('Instruções completas de build e deploy serão adicionadas na Task 9.4');
    });
  });

  describe('Pré-requisitos documentados', () => {
    it('deve documentar pré-requisitos para build local', () => {
      expect(readmeContent).toContain('#### Para Build Local');
      expect(readmeContent).toContain('Node.js 20.x ou superior');
      expect(readmeContent).toContain('npm 10.x ou superior');
      expect(readmeContent).toContain('TypeScript 5.3+');
    });

    it('deve documentar pré-requisitos para deploy AWS', () => {
      expect(readmeContent).toContain('#### Para Deploy AWS');
      expect(readmeContent).toContain('AWS CLI');
      expect(readmeContent).toContain('Terraform');
      expect(readmeContent).toContain('Credenciais AWS');
    });

    it('deve listar permissões IAM necessárias', () => {
      expect(readmeContent).toContain('lambda:CreateFunction');
      expect(readmeContent).toContain('lambda:UpdateFunctionCode');
      expect(readmeContent).toContain('iam:CreateRole');
    });
  });

  describe('Instruções de Build Local', () => {
    it('deve incluir comando de instalação de dependências', () => {
      expect(readmeContent).toContain('npm install');
    });

    it('deve incluir comando de compilação', () => {
      expect(readmeContent).toContain('npm run build');
    });

    it('deve explicar o que acontece durante o build', () => {
      expect(readmeContent).toContain('O que acontece:');
      expect(readmeContent).toContain('TypeScript Compiler');
      expect(readmeContent).toContain('dist/');
    });

    it('deve mostrar estrutura de diretórios gerada', () => {
      expect(readmeContent).toContain('Estrutura gerada:');
      expect(readmeContent).toContain('dist/');
      expect(readmeContent).toContain('handlers/');
      expect(readmeContent).toContain('services/');
    });

    it('deve incluir passos de verificação do build', () => {
      expect(readmeContent).toContain('Verificar Build');
      expect(readmeContent).toContain('ls -la dist/');
    });
  });

  describe('Preparação de Pacote Lambda', () => {
    it('deve documentar criação de pacote Lambda', () => {
      expect(readmeContent).toContain('Criar Pacote Lambda');
      expect(readmeContent).toContain('lambda-package');
      expect(readmeContent).toContain('zip');
    });

    it('deve incluir comandos para copiar arquivos compilados', () => {
      expect(readmeContent).toContain('cp -r dist/*');
    });

    it('deve incluir comando para criar ZIP', () => {
      expect(readmeContent).toContain('zip -r');
      expect(readmeContent).toContain('lambda-deployment.zip');
    });

    it('deve incluir validação do pacote', () => {
      expect(readmeContent).toContain('Validar Pacote');
      expect(readmeContent).toContain('unzip -l');
    });
  });

  describe('Deploy na AWS', () => {
    it('deve documentar opções de deploy', () => {
      expect(readmeContent).toContain('Deploy na AWS');
      expect(readmeContent).toContain('Opção 1: Deploy Manual via AWS CLI');
      expect(readmeContent).toContain('Opção 2: Deploy com Terraform');
    });

    it('deve incluir criação de IAM Role', () => {
      expect(readmeContent).toContain('Criar IAM Role');
      expect(readmeContent).toContain('aws iam create-role');
      expect(readmeContent).toContain('trust-policy.json');
    });

    it('deve incluir criação de função Lambda', () => {
      expect(readmeContent).toContain('Criar Lambda Function');
      expect(readmeContent).toContain('aws lambda create-function');
      expect(readmeContent).toContain('--function-name');
      expect(readmeContent).toContain('--runtime nodejs20.x');
    });

    it('deve incluir atualização de código', () => {
      expect(readmeContent).toContain('Atualizar Código da Lambda');
      expect(readmeContent).toContain('aws lambda update-function-code');
    });

    it('deve incluir teste da Lambda', () => {
      expect(readmeContent).toContain('Testar Lambda na AWS');
      expect(readmeContent).toContain('aws lambda invoke');
      expect(readmeContent).toContain('test-event.json');
    });
  });

  describe('Deploy com Terraform', () => {
    it('deve mencionar Terraform como opção futura', () => {
      expect(readmeContent).toContain('Deploy com Terraform (Futuro)');
      expect(readmeContent).toContain('Task 8');
    });

    it('deve mostrar estrutura esperada do Terraform', () => {
      expect(readmeContent).toContain('infra/');
      expect(readmeContent).toContain('main.tf');
      expect(readmeContent).toContain('variables.tf');
      expect(readmeContent).toContain('outputs.tf');
    });

    it('deve incluir comandos básicos do Terraform', () => {
      expect(readmeContent).toContain('terraform init');
      expect(readmeContent).toContain('terraform plan');
      expect(readmeContent).toContain('terraform apply');
    });

    it('deve incluir exemplo de configuração', () => {
      expect(readmeContent).toContain('aws_lambda_function');
      expect(readmeContent).toContain('resource');
    });
  });

  describe('Configurações de Produção', () => {
    it('deve incluir checklist de deploy', () => {
      expect(readmeContent).toContain('Checklist de Deploy');
      expect(readmeContent).toContain('npm test');
      expect(readmeContent).toContain('Coverage');
    });

    it('deve documentar configurações recomendadas', () => {
      expect(readmeContent).toContain('Configurações Recomendadas');
      expect(readmeContent).toContain('Timeout:');
      expect(readmeContent).toContain('Memória:');
    });

    it('deve incluir timeout recomendado', () => {
      expect(readmeContent).toContain('30 segundos');
      expect(readmeContent).toContain('60 segundos');
    });

    it('deve incluir configuração de memória', () => {
      expect(readmeContent).toContain('256 MB');
      expect(readmeContent).toContain('512 MB');
    });

    it('deve documentar variáveis de ambiente', () => {
      expect(readmeContent).toContain('Variáveis de Ambiente');
      expect(readmeContent).toContain('NODE_ENV');
      expect(readmeContent).toContain('MAX_FILE_SIZE');
    });
  });

  describe('Monitoramento e Logs', () => {
    it('deve documentar acesso aos logs', () => {
      expect(readmeContent).toContain('Monitoramento e Logs');
      expect(readmeContent).toContain('CloudWatch');
    });

    it('deve incluir comandos para acessar logs', () => {
      expect(readmeContent).toContain('aws logs');
      expect(readmeContent).toContain('describe-log-groups');
      expect(readmeContent).toContain('aws logs tail');
    });

    it('deve documentar métricas importantes', () => {
      expect(readmeContent).toContain('Métricas Importantes');
      expect(readmeContent).toContain('Invocations');
      expect(readmeContent).toContain('Duration');
      expect(readmeContent).toContain('Errors');
    });
  });

  describe('Troubleshooting', () => {
    it('deve incluir seção de troubleshooting', () => {
      expect(readmeContent).toContain('Troubleshooting');
    });

    it('deve documentar erro de módulo não encontrado', () => {
      expect(readmeContent).toContain('Cannot find module');
      expect(readmeContent).toContain('Causa:');
      expect(readmeContent).toContain('Solução:');
    });

    it('deve documentar erro de timeout', () => {
      expect(readmeContent).toContain('Task timed out');
      expect(readmeContent).toContain('--timeout');
    });

    it('deve documentar erro de memória', () => {
      expect(readmeContent).toContain('Runtime exited with error');
      expect(readmeContent).toContain('--memory-size');
    });
  });

  describe('Rollback', () => {
    it('deve documentar processo de rollback', () => {
      expect(readmeContent).toContain('Rollback');
    });

    it('deve incluir rollback manual', () => {
      expect(readmeContent).toContain('Rollback Manual');
      expect(readmeContent).toContain('list-versions-by-function');
    });

    it('deve incluir rollback com Terraform', () => {
      expect(readmeContent).toContain('Rollback com Terraform');
    });
  });

  describe('CI/CD e Automação', () => {
    it('deve mencionar automação de deploy', () => {
      expect(readmeContent).toContain('Automação de Deploy');
      expect(readmeContent).toContain('CI/CD');
    });

    it('deve incluir exemplo de workflow', () => {
      expect(readmeContent).toContain('workflow');
      expect(readmeContent).toContain('.github/workflows');
    });
  });

  describe('Comandos Úteis', () => {
    it('deve listar comandos úteis de deploy', () => {
      expect(readmeContent).toContain('Comandos Úteis de Deploy');
    });

    it('deve incluir comando para verificar status', () => {
      expect(readmeContent).toContain('aws lambda get-function');
    });

    it('deve incluir comando para ver configuração', () => {
      expect(readmeContent).toContain('get-function-configuration');
    });

    it('deve incluir comando para deletar função', () => {
      expect(readmeContent).toContain('delete-function');
      expect(readmeContent).toContain('cuidado');
    });
  });

  describe('Estrutura e Formatação', () => {
    it('deve ter seções bem estruturadas com headers', () => {
      const buildSection = readmeContent.indexOf('## 🔧 Build e Deploy');
      const nextSection = readmeContent.indexOf('## 🏛️ Padrão de Arquitetura');
      
      expect(buildSection).toBeGreaterThan(-1);
      expect(nextSection).toBeGreaterThan(buildSection);
    });

    it('deve conter blocos de código formatados', () => {
      const codeBlockCount = (readmeContent.match(/```bash/g) || []).length;
      expect(codeBlockCount).toBeGreaterThan(15); // Deve ter muitos exemplos de código
    });

    it('deve conter listas formatadas', () => {
      expect(readmeContent).toContain('- [ ]'); // Checklists
      expect(readmeContent).toContain('- ✅'); // Items completados
    });
  });

  describe('Integração com outras seções do README', () => {
    it('deve manter seções anteriores intactas', () => {
      expect(readmeContent).toContain('## 📋 Descrição');
      expect(readmeContent).toContain('## 🏗️ Arquitetura e Componentes');
      expect(readmeContent).toContain('## 💡 Como Usar');
      expect(readmeContent).toContain('## 📚 Exemplos');
    });

    it('deve estar posicionada após a seção de Exemplos', () => {
      const exemplosIndex = readmeContent.indexOf('## 📚 Exemplos');
      const buildIndex = readmeContent.indexOf('## 🔧 Build e Deploy');
      
      expect(buildIndex).toBeGreaterThan(exemplosIndex);
    });

    it('deve estar antes da seção de Arquitetura', () => {
      const buildIndex = readmeContent.indexOf('## 🔧 Build e Deploy');
      const arquiteturaIndex = readmeContent.indexOf('## 🏛️ Padrão de Arquitetura');
      
      expect(buildIndex).toBeLessThan(arquiteturaIndex);
    });
  });

  describe('Requisitos de Especificação', () => {
    it('deve atender ao requisito de instruções de build', () => {
      // Baseado em lambda-infrastructure/spec.md - Scenario: Instruções de deploy
      expect(readmeContent).toContain('build');
      expect(readmeContent).toContain('npm run build');
    });

    it('deve atender ao requisito de instruções de deploy com Terraform', () => {
      // Baseado em lambda-infrastructure/spec.md - Scenario: Instruções de deploy
      expect(readmeContent).toContain('Deploy com Terraform');
      expect(readmeContent).toContain('terraform');
    });

    it('deve atender ao requisito de instruções de testes locais', () => {
      // Baseado em lambda-infrastructure/spec.md - Scenario: Instruções de deploy
      expect(readmeContent).toContain('testes locais');
      expect(readmeContent).toContain('npm run invoke:example');
    });

    it('deve ter instruções claras e passo a passo', () => {
      // Baseado em lambda-infrastructure/spec.md - as instruções DEVE ser claras e passo a passo
      expect(readmeContent).toContain('#### 1.');
      expect(readmeContent).toContain('#### 2.');
      expect(readmeContent).toContain('##### 1.');
    });
  });
});
