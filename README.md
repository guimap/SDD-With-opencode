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

O projeto inclui exemplos completos que demonstram o processamento de diferentes tipos de email. Abaixo estão cenários de uso com o output esperado para cada caso.

### Exemplo 1: Email Simples (Texto Plano)

**Arquivo:** `examples/simple-email.mime`

**Comando:**
```bash
npm run invoke -- examples/simple-email.mime
```

**Conteúdo do arquivo MIME:**
```
From: john.doe@example.com
To: jane.smith@company.com
Subject: Meeting Reminder
Date: Mon, 15 Mar 2024 14:30:00 +0000
Content-Type: text/plain; charset=UTF-8

Hi Jane,

Just a quick reminder about our meeting tomorrow at 2 PM.

Best regards,
John
```

**Output esperado:**
```json
{
  "success": true,
  "email": {
    "from": "john.doe@example.com",
    "to": "jane.smith@company.com",
    "subject": "Meeting Reminder",
    "date": "2024-03-15T14:30:00.000Z",
    "body": "Hi Jane,\n\nJust a quick reminder about our meeting tomorrow at 2 PM.\n\nBest regards,\nJohn",
    "attachments": []
  },
  "metadata": {
    "totalAttachments": 0,
    "pdfAttachments": 0,
    "processedAt": "2024-03-25T10:30:00.000Z",
    "fileSize": 234
  }
}
```

**Validações realizadas:**
- ✅ Headers extraídos corretamente (From, To, Subject, Date)
- ✅ Corpo do email em texto plano extraído
- ✅ Nenhum attachment detectado
- ✅ Arquivo dentro do limite de 10MB

---

### Exemplo 2: Email com PDF Anexado

**Arquivo:** `examples/email-with-pdf.mime`

**Comando:**
```bash
npm run invoke:example
# ou
npm run invoke -- examples/email-with-pdf.mime
```

**Conteúdo do arquivo MIME (simplificado):**
```
From: billing@company.com
To: customer@example.com
Subject: Invoice #12345 - March 2024
Date: Fri, 25 Mar 2024 09:00:00 +0000
Content-Type: multipart/mixed; boundary="----=_Part_123_456789"

------=_Part_123_456789
Content-Type: text/plain; charset=UTF-8

Dear Customer,

Please find attached your invoice for March 2024.

Thank you for your business.

------=_Part_123_456789
Content-Type: application/pdf; name="invoice-march-2024.pdf"
Content-Disposition: attachment; filename="invoice-march-2024.pdf"
Content-Transfer-Encoding: base64

JVBERi0xLjQKJeLjz9MK...
[PDF content in base64]
%%EOF

------=_Part_123_456789--
```

**Output esperado:**
```json
{
  "success": true,
  "email": {
    "from": "billing@company.com",
    "to": "customer@example.com",
    "subject": "Invoice #12345 - March 2024",
    "date": "2024-03-25T09:00:00.000Z",
    "body": "Dear Customer,\n\nPlease find attached your invoice for March 2024.\n\nThank you for your business.",
    "attachments": [
      {
        "filename": "invoice-march-2024.pdf",
        "contentType": "application/pdf",
        "size": 8192,
        "isPdf": true,
        "isValid": true,
        "validation": {
          "signatureValid": true,
          "mimeTypeValid": true,
          "sizeValid": true,
          "pdfVersion": "1.4"
        }
      }
    ]
  },
  "metadata": {
    "totalAttachments": 1,
    "pdfAttachments": 1,
    "processedAt": "2024-03-25T10:30:00.000Z",
    "fileSize": 12456
  }
}
```

**Validações realizadas:**
- ✅ Email multipart detectado corretamente
- ✅ Boundary extraído: `----=_Part_123_456789`
- ✅ Corpo do email separado dos attachments
- ✅ Attachment PDF identificado por content-type `application/pdf`
- ✅ Assinatura PDF validada (%PDF-)
- ✅ Metadados do attachment extraídos (filename, size, contentType)
- ✅ Tamanho do PDF dentro do limite (< 10MB)

---

### Exemplo 3: Email com Múltiplos Attachments

**Arquivo:** `examples/email-multi-attachments.mime`

**Comando:**
```bash
npm run invoke -- examples/email-multi-attachments.mime
```

**Output esperado:**
```json
{
  "success": true,
  "email": {
    "from": "project@company.com",
    "to": "team@example.com",
    "subject": "Project Documents",
    "date": "2024-03-25T10:00:00.000Z",
    "body": "Please review the attached project documents.",
    "attachments": [
      {
        "filename": "proposal.pdf",
        "contentType": "application/pdf",
        "size": 15360,
        "isPdf": true,
        "isValid": true,
        "validation": {
          "signatureValid": true,
          "mimeTypeValid": true,
          "sizeValid": true,
          "pdfVersion": "1.7"
        }
      },
      {
        "filename": "contract.pdf",
        "contentType": "application/pdf",
        "size": 20480,
        "isPdf": true,
        "isValid": true,
        "validation": {
          "signatureValid": true,
          "mimeTypeValid": true,
          "sizeValid": true,
          "pdfVersion": "1.6"
        }
      },
      {
        "filename": "notes.txt",
        "contentType": "text/plain",
        "size": 512,
        "isPdf": false,
        "isValid": true
      }
    ]
  },
  "metadata": {
    "totalAttachments": 3,
    "pdfAttachments": 2,
    "processedAt": "2024-03-25T10:30:00.000Z",
    "fileSize": 45678
  }
}
```

**Validações realizadas:**
- ✅ Múltiplos attachments detectados e processados
- ✅ PDFs identificados corretamente (2 de 3 attachments)
- ✅ Attachments não-PDF também processados (notes.txt)
- ✅ Cada PDF validado individualmente
- ✅ Metadados extraídos para todos os attachments

---

### Exemplo 4: Email Malformado (Tratamento de Erro)

**Arquivo:** `examples/malformed-email.mime`

**Comando:**
```bash
npm run invoke -- examples/malformed-email.mime
```

**Conteúdo do arquivo MIME (malformado):**
```
From: invalid
To: 
Subject: 
This is not a valid MIME format
Missing headers and structure
```

**Output esperado:**
```json
{
  "success": false,
  "error": {
    "message": "Erro XPTO ocorrido, DEVEMOS lidar com exceção",
    "type": "MimeParsingError",
    "details": "Email MIME malformado: headers obrigatórios ausentes ou inválidos",
    "originalError": "Cannot parse MIME headers"
  },
  "processedAt": "2024-03-25T10:30:00.000Z"
}
```

**Validações realizadas:**
- ✅ Email malformado detectado
- ✅ Mensagem de erro padrão retornada
- ✅ Detalhes do erro incluídos para debugging
- ✅ Processamento interrompido de forma segura

---

### Exemplo 5: Arquivo Excede Limite de Tamanho

**Arquivo:** `large-email.mime` (> 10MB)

**Comando:**
```bash
npm run invoke -- large-email.mime
```

**Output esperado:**
```json
{
  "success": false,
  "error": {
    "message": "Arquivo excede o limite de tamanho permitido",
    "type": "FileSizeExceededError",
    "details": {
      "fileSize": 12582912,
      "fileSizeMB": 12.0,
      "maxSize": 10485760,
      "maxSizeMB": 10.0
    }
  },
  "processedAt": "2024-03-25T10:30:00.000Z"
}
```

**Validações realizadas:**
- ✅ Tamanho do arquivo validado antes do processamento
- ✅ Limite de 10MB aplicado corretamente
- ✅ Erro retornado com detalhes do tamanho
- ✅ Processamento não iniciado para economizar recursos

---

### Exemplo 6: PDF com Assinatura Inválida

**Arquivo:** `examples/email-invalid-pdf.mime`

**Comando:**
```bash
npm run invoke -- examples/email-invalid-pdf.mime
```

**Output esperado:**
```json
{
  "success": true,
  "email": {
    "from": "sender@example.com",
    "to": "recipient@example.com",
    "subject": "Document with Invalid PDF",
    "date": "2024-03-25T10:00:00.000Z",
    "body": "Please check the attached file.",
    "attachments": [
      {
        "filename": "fake-document.pdf",
        "contentType": "application/pdf",
        "size": 4096,
        "isPdf": false,
        "isValid": false,
        "validation": {
          "signatureValid": false,
          "mimeTypeValid": true,
          "sizeValid": true,
          "error": "Assinatura PDF não encontrada (%PDF-)"
        }
      }
    ]
  },
  "metadata": {
    "totalAttachments": 1,
    "pdfAttachments": 0,
    "processedAt": "2024-03-25T10:30:00.000Z",
    "fileSize": 6789
  }
}
```

**Validações realizadas:**
- ✅ Attachment com content-type PDF detectado
- ✅ Assinatura PDF (%PDF-) não encontrada
- ✅ Attachment marcado como inválido (`isValid: false`)
- ✅ Email processado com sucesso, mas PDF rejeitado
- ✅ Detalhes da validação incluídos

---

### Resumo dos Cenários de Teste

| Cenário | Arquivo | Resultado Esperado |
|---------|---------|-------------------|
| Email simples sem attachments | `simple-email.mime` | ✅ Success, 0 attachments |
| Email com PDF válido | `email-with-pdf.mime` | ✅ Success, 1 PDF attachment válido |
| Email com múltiplos attachments | `email-multi-attachments.mime` | ✅ Success, múltiplos attachments |
| Email malformado | `malformed-email.mime` | ❌ Error, mensagem padrão |
| Arquivo > 10MB | `large-email.mime` | ❌ Error, limite excedido |
| PDF com assinatura inválida | `email-invalid-pdf.mime` | ✅ Success, PDF inválido detectado |

### Criando Seus Próprios Exemplos

Você pode criar seus próprios arquivos MIME para teste:

1. **Salve um email como arquivo `.eml` ou `.mime`** do seu cliente de email
2. **Use ferramentas online** para gerar MIME a partir de texto
3. **Crie manualmente** seguindo o formato MIME RFC 2822

**Dica:** Para testar com arquivos grandes, use o comando `truncate` ou `dd` para criar arquivos de teste:

```bash
# Criar arquivo de 11MB para testar limite
dd if=/dev/zero of=large-email.mime bs=1M count=11
```

### Interpretando os Resultados

**Campos importantes no output:**

- **`success`**: `true` se o email foi processado, `false` se houve erro crítico
- **`email.attachments[].isPdf`**: Indica se o attachment é um PDF válido
- **`email.attachments[].isValid`**: Indica se o attachment passou em todas as validações
- **`metadata.pdfAttachments`**: Contagem de PDFs válidos encontrados
- **`error`**: Presente apenas quando `success: false`, contém detalhes do erro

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
