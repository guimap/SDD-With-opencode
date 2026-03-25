# Lambda Processador de Emails

Lambda AWS para processamento de arquivos de email em formato MIME raw. Este projeto foi desenvolvido para processar emails, extrair conteúdo e attachments (especialmente PDFs), e servir como template base para futuras lambdas de processamento.

## 📋 Descrição

Este projeto implementa uma AWS Lambda que:
- Processa arquivos de email em formato MIME raw
- Extrai headers básicos (From, To, Subject, Date)
- Extrai corpo do email em texto plano
- Identifica e valida attachments PDF
- Fornece interface CLI para testes locais
- Está preparada para integração futura com AWS SQS

## 🏗️ Arquitetura e Componentes

### Estrutura de Diretórios

```
lambda-processador-emails/
├── app/
│   └── src/
│       ├── handlers/        # Lambda handlers e CLI handlers
│       ├── services/        # Lógica de negócio (EmailParserService, PdfValidatorService)
│       ├── utils/           # Utilitários de parse MIME
│       ├── models/          # Modelos de dados (Email, Attachment)
│       ├── interfaces/      # Interfaces TypeScript (IPipeline)
│       ├── pipelines/       # Pipelines de processamento (futuro)
│       └── repositories/    # Camada de dados (futuro)
├── infra/                   # Infraestrutura Terraform
├── examples/                # Arquivos MIME de exemplo para testes
├── scripts/                 # Scripts utilitários (invoke.js)
├── tests/                   # Testes unitários
└── dist/                    # Código compilado TypeScript
```

### Componentes Principais

#### **Services**
- **EmailParserService**: Serviço principal para parse de emails MIME
  - Extrai headers (From, To, Subject, Date)
  - Extrai corpo do email
  - Identifica e processa attachments
  - Valida tamanho máximo (10MB)

- **PdfValidatorService**: Validação de arquivos PDF
  - Verifica assinatura básica (%PDF-)
  - TODO: Validação avançada de conteúdo

#### **Utils**
- **mime-header-parser**: Extrai e parseia headers MIME
- **mime-body-extractor**: Extrai corpo do email
- **multipart-detector**: Detecta emails multipart/mixed
- **attachment-metadata-extractor**: Extrai metadados de attachments

#### **Models**
- **Email**: Modelo de dados do email processado
- **Attachment**: Modelo de dados de attachment

#### **Interfaces**
- **IPipeline**: Interface para pipelines de processamento (futura expansão)

## 🛠️ Tecnologias Utilizadas

- **Runtime**: Node.js 20.x
- **Linguagem**: TypeScript 5.3+
- **Cloud**: AWS Lambda
- **Infraestrutura**: Terraform (futuro)
- **Testes**: Jest
- **Build**: TypeScript Compiler (tsc)

## 📦 Requisitos do Sistema

### Desenvolvimento Local
- Node.js 20.x ou superior
- npm 10.x ou superior
- TypeScript 5.3+

### Deploy AWS
- AWS CLI configurado
- Terraform (para infraestrutura)
- Credenciais AWS com permissões para Lambda

## 🚀 Instalação

```bash
# Clone o repositório
git clone <repo-url>
cd lambda-processador-emails

# Instale as dependências
npm install

# Compile o código TypeScript
npm run build
```

## 💡 Como Usar

### Instalação de Dependências

Antes de começar, certifique-se de instalar todas as dependências do projeto:

```bash
npm install
```

Este comando instala:
- TypeScript e tipos necessários (`@types/node`, `@types/jest`)
- Jest para testes unitários
- ts-jest para executar testes TypeScript
- Todas as dependências de desenvolvimento

### Compilação do Projeto

Para compilar o código TypeScript para JavaScript:

```bash
npm run build
```

**O que acontece:**
- TypeScript Compiler (`tsc`) compila os arquivos `.ts` em `app/src/`
- Código compilado é gerado no diretório `dist/`
- Verifica erros de tipo e sintaxe

**Saída esperada:**
```
dist/
├── handlers/
├── services/
├── utils/
├── models/
└── interfaces/
```

### Execução Local

#### Processar um arquivo MIME específico

```bash
npm run invoke -- <caminho-para-arquivo.mime>
```

**Exemplo 1: Email simples**
```bash
npm run invoke -- examples/simple-email.mime
```

**Exemplo 2: Email com PDF anexado**
```bash
npm run invoke -- examples/email-with-pdf.mime
```

**Saída esperada:**
```json
=== Lambda Email Processor - Local Invoke ===

Processando arquivo: examples/email-with-pdf.mime

Arquivo lido com sucesso (15234 bytes)

Processando email...

=== Resultado ===
{
  "success": true,
  "email": {
    "from": "sender@example.com",
    "to": "recipient@example.com",
    "subject": "Invoice #12345",
    "date": "2024-03-15T10:30:00.000Z",
    "body": "Please find attached the invoice for this month.",
    "attachments": [
      {
        "filename": "invoice.pdf",
        "contentType": "application/pdf",
        "size": 8192,
        "isPdf": true,
        "isValid": true
      }
    ]
  }
}

✓ Processamento concluído com sucesso
```

#### Atalho para exemplo padrão

Para executar rapidamente com o exemplo incluído:

```bash
npm run invoke:example
```

Este comando executa automaticamente:
```bash
node scripts/invoke.js examples/email-with-pdf.mime
```

### Flags e Opções Disponíveis

#### Script invoke.js

**Uso básico:**
```bash
node scripts/invoke.js <caminho-arquivo>
```

**Validações automáticas:**
- ✅ Verifica se o arquivo existe
- ✅ Valida se é um arquivo (não diretório)
- ✅ Verifica limite de tamanho (10MB máximo)
- ✅ Valida encoding UTF-8

**Códigos de saída:**
- `0` - Processamento bem-sucedido
- `1` - Erro (arquivo não encontrado, tamanho excedido, falha no processamento)

**Exemplos de erro:**

```bash
# Arquivo não encontrado
$ npm run invoke -- arquivo-inexistente.mime
Erro: Arquivo não encontrado: arquivo-inexistente.mime

# Arquivo muito grande
$ npm run invoke -- arquivo-grande.mime
Erro: Arquivo excede limite de 10MB
Tamanho: 12.45MB

# Sem argumentos
$ npm run invoke
Erro: Caminho do arquivo MIME não especificado

Uso: node scripts/invoke.js <path-to-mime-file>

Exemplos:
  node scripts/invoke.js examples/simple-email.mime
  node scripts/invoke.js examples/email-with-pdf.mime
  npm run invoke -- examples/email-with-pdf.mime
  npm run invoke:example
```

### Executar Testes

#### Todos os testes
```bash
npm test
```

Executa toda a suite de testes unitários com Jest.

**Saída esperada:**
```
 PASS  app/src/services/__tests__/EmailParserService.test.ts
 PASS  app/src/services/__tests__/PdfValidatorService.test.ts
 PASS  app/src/utils/__tests__/mime-header-parser.test.ts

Test Suites: 8 passed, 8 total
Tests:       45 passed, 45 total
Snapshots:   0 total
Time:        2.456 s
```

#### Modo watch (desenvolvimento)
```bash
npm run test:watch
```

Mantém Jest rodando e reexecuta testes automaticamente quando arquivos são modificados.

**Útil para:**
- Desenvolvimento iterativo
- TDD (Test-Driven Development)
- Feedback imediato de mudanças

#### Coverage de testes
```bash
npm run test:coverage
```

Gera relatório completo de cobertura de código.

**Saída esperada:**
```
--------------------------|---------|----------|---------|---------|-------------------
File                      | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s
--------------------------|---------|----------|---------|---------|-------------------
All files                 |   92.15 |    88.23 |   94.44 |   92.15 |
 services                 |   95.23 |    91.66 |  100.00 |   95.23 |
  EmailParserService.ts   |   96.15 |    93.75 |  100.00 |   96.15 | 45-47
  PdfValidatorService.ts  |   94.11 |    87.50 |  100.00 |   94.11 | 23-25
 utils                    |   89.47 |    84.61 |   88.88 |   89.47 |
  mime-header-parser.ts   |   90.00 |    85.71 |   88.88 |   90.00 | 67-69
--------------------------|---------|----------|---------|---------|-------------------
```

**Relatório HTML:**
- Gerado em: `coverage/lcov-report/index.html`
- Abra no navegador para visualização interativa

### Comandos de Desenvolvimento Úteis

#### Limpar build anterior
```bash
rm -rf dist/
```

#### Compilar e executar em sequência
```bash
npm run build && npm run invoke:example
```

#### Verificar tipos sem compilar
```bash
npx tsc --noEmit
```

Valida tipos TypeScript sem gerar arquivos de saída.

#### Executar arquivo TypeScript diretamente (desenvolvimento)
```bash
npx ts-node app/src/handlers/lambda.ts
```

#### Listar exemplos disponíveis
```bash
ls -lh examples/
```

**Exemplos incluídos:**
- `simple-email.mime` - Email básico sem attachments
- `email-with-pdf.mime` - Email com PDF anexado (cenário completo)

### Workflow Completo de Desenvolvimento

```bash
# 1. Instalar dependências
npm install

# 2. Compilar projeto
npm run build

# 3. Executar testes
npm test

# 4. Testar localmente com exemplo
npm run invoke:example

# 5. Desenvolver com testes em watch
npm run test:watch
# (em outro terminal)

# 6. Validar coverage antes de commit
npm run test:coverage
```

### Dicas e Melhores Práticas

1. **Sempre compile antes de testar mudanças:**
   ```bash
   npm run build && npm run invoke:example
   ```

2. **Use test:watch durante desenvolvimento:**
   - Feedback instantâneo
   - Detecta problemas rapidamente

3. **Valide coverage regularmente:**
   - Meta: >90% de cobertura
   - Identifique código não testado

4. **Teste com seus próprios arquivos MIME:**
   ```bash
   npm run invoke -- /path/to/seu-email.mime
   ```

5. **Verifique limites:**
   - Arquivos até 10MB
   - UTF-8 encoding obrigatório
   - Validação automática de PDF

## 📚 Exemplos

> **Nota**: Exemplos detalhados de uso serão adicionados na Task 9.3

O projeto inclui arquivos MIME de exemplo no diretório `examples/` para facilitar testes locais.

## 🔧 Build e Deploy

> **Nota**: Instruções completas de build e deploy serão adicionadas na Task 9.4

### Build Local
```bash
npm run build
```

### Deploy AWS
Infraestrutura Terraform será configurada no diretório `infra/`.

## 🏛️ Padrão de Arquitetura

Este projeto segue um padrão arquitetural em camadas:

1. **Handlers**: Ponto de entrada (Lambda ou CLI)
2. **Services**: Lógica de negócio e processamento
3. **Utils**: Utilitários reutilizáveis
4. **Models**: Estruturas de dados
5. **Repositories**: Acesso a dados (futuro)
6. **Pipelines**: Orquestração de processamento (futuro)

## 🔒 Limitações e TODOs

### Limitações Atuais
- ✅ Processamento in-memory (limite de 10MB)
- ✅ Suporte apenas UTF-8 encoding
- ✅ Validação básica de PDF (apenas assinatura)
- ✅ Parser MIME simplificado (casos básicos)

### Evoluções Futuras (TODOs)
- ⏳ Streaming para emails grandes
- ⏳ Suporte a múltiplos encodings
- ⏳ Validação avançada de PDF
- ⏳ Integração com AWS SQS
- ⏳ Logs estruturados e métricas
- ⏳ Dead Letter Queue
- ⏳ CloudWatch integration

## 🧪 Testes

O projeto utiliza Jest para testes unitários:

```bash
# Rodar todos os testes
npm test

# Rodar testes em modo watch
npm run test:watch

# Gerar relatório de coverage
npm run test:coverage
```

Testes estão localizados em:
- `app/src/services/__tests__/` - Testes de services
- `tests/` - Testes adicionais

## 📝 Tratamento de Exceções

O projeto implementa tratamento básico de exceções com mensagens padronizadas:

```
"Erro XPTO ocorrido, DEVEMOS lidar com exceção"
```

TODOs estão marcados no código para evolução do tratamento de erros, incluindo:
- Logs estruturados
- Categorização de erros
- Retry logic
- Circuit breakers

## 🤝 Contribuindo

Este projeto serve como template base. Ao contribuir:

1. Mantenha a estrutura de diretórios definida
2. Adicione TODOs para evoluções futuras
3. Documente decisões arquiteturais
4. Mantenha cobertura de testes adequada
5. Siga os padrões TypeScript do projeto

## 📄 Licença

MIT

---

**Status**: MVP funcional para processamento local de emails MIME
**Próximos Passos**: Integração SQS, streaming, validação avançada
