## Why

Precisamos de uma estrutura base para uma lambda AWS que processará arquivos de email em formato MIME raw. Esta lambda será futuramente invocada por SQS para processamento de emails em background, mas inicialmente precisa ser testável localmente via CLI. A estrutura deve servir como template para futuras lambdas de processamento e seguir boas práticas de arquitetura com separação de responsabilidades.

## What Changes

- **Criação da estrutura base do projeto** seguindo o padrão definido no contexto
- **Implementação de um handler CLI** para invocar a lambda localmente com arquivos MIME
- **Parser básico de MIME** para extrair conteúdo do email e attachments (PDF)
- **Validação mínima de PDF** com TODOs para evolução
- **Tratamento básico de exceções** com mensagem padrão e TODOs para melhorias
- **Terraform mínimo** para deploy da lambda na AWS
- **Exemplos completos** no README.md para demonstração
- **Scripts de invocação** no package.json para facilitar testes

## Capabilities

### New Capabilities
- **email-processing**: Capacidade de processar arquivos de email em formato MIME raw, extraindo conteúdo e attachments PDF
- **local-lambda-testing**: Capacidade de testar handlers Lambda localmente via CLI com arquivos de entrada
- **lambda-infrastructure**: Capacidade de provisionar infraestrutura básica de Lambda na AWS usando Terraform

### Modified Capabilities
<!-- Nenhuma capability existente será modificada -->

## Impact

- **Novo diretório no projeto**: `lambda-processador-emails/` com estrutura completa
- **Tecnologias envolvidas**: TypeScript, Node.js, AWS Lambda, Terraform
- **Dependências**: AWS SDK (futuro), bibliotecas para parse MIME (se necessário)
- **Processamento**: In-memory inicialmente, com TODOs para streaming
- **Segurança**: TODOs para validação de PDFs e tratamento de arquivos maliciosos
- **Testabilidade**: Foco em testes locais antes de deploy na AWS