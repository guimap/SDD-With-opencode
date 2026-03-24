## ADDED Requirements

### Requirement: Provisionar infraestrutura Lambda com Terraform
O sistema DEVE provisionar infraestrutura básica para Lambda AWS usando Terraform.

#### Scenario: Configuração mínima de Lambda
- **WHEN** o Terraform é aplicado
- **THEN** DEVE criar uma Lambda function com runtime Node.js
- **AND** DEVE configurar IAM role básica para a Lambda
- **AND** DEVE configurar CloudWatch Logs para a Lambda

#### Scenario: Variáveis de configuração
- **WHEN** o Terraform é configurado
- **THEN** DEVE usar variáveis para: nome da Lambda, região AWS, tamanho de memória
- **AND** DEVE ter valores padrão sensíveis para desenvolvimento

### Requirement: Estrutura de diretórios do projeto
O sistema DEVE seguir estrutura de diretórios definida.

#### Scenario: Diretório app com estrutura completa
- **WHEN** o projeto é criado
- **THEN** DEVE existir diretório `app/src/` com subdiretórios: handlers, services, repositories, models, interfaces, pipelines
- **AND** cada subdiretório DEVE ter arquivo .gitkeep ou exemplo

#### Scenario: Diretório infra com Terraform
- **WHEN** o projeto é criado
- **THEN** DEVE existir diretório `infra/` com arquivos: main.tf, variables.tf, outputs.tf
- **AND** os arquivos DEVE conter configuração básica funcional

#### Scenario: Diretório de exemplos
- **WHEN** o projeto é criado
- **THEN** DEVE existir diretório `examples/` com arquivos MIME de teste
- **AND** os exemplos DEVE cobrir casos básicos

### Requirement: Configuração do projeto TypeScript
O sistema DEVE incluir configuração adequada para TypeScript.

#### Scenario: Configuração do TypeScript
- **WHEN** o projeto é criado
- **THEN** DEVE existir `tsconfig.json` com configuração para Node.js/Lambda
- **AND** a configuração DEVE incluir target ES2020 e module commonjs

#### Scenario: Configuração do package.json
- **WHEN** o projeto é criado
- **THEN** DEVE existir `package.json` com scripts: invoke, invoke:example, build, test
- **AND** DEVE incluir dependências básicas: @types/node, typescript

### Requirement: Documentação do projeto
O sistema DEVE incluir documentação básica.

#### Scenario: README.md completo
- **WHEN** o projeto é criado
- **THEN** DEVE existir `README.md` com seções: Como Usar, Exemplos, Estrutura do Projeto
- **AND** DEVE incluir exemplos de comandos e output esperado

#### Scenario: Instruções de deploy
- **WHEN** o usuário lê o README
- **THEN** DEVE encontrar instruções para: build, deploy com Terraform, testes locais
- **AND** as instruções DEVE ser claras e passo a passo