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

Esta seção fornece instruções completas para compilar o projeto localmente e fazer deploy na AWS como Lambda function.

### Pré-requisitos

#### Para Build Local
- Node.js 20.x ou superior
- npm 10.x ou superior
- TypeScript 5.3+

#### Para Deploy AWS
- AWS CLI v2 instalado e configurado
- Terraform 1.5+ instalado
- Credenciais AWS configuradas (`~/.aws/credentials`)
- Permissões IAM necessárias:
  - `lambda:CreateFunction`
  - `lambda:UpdateFunctionCode`
  - `iam:CreateRole`
  - `iam:AttachRolePolicy`
  - `logs:CreateLogGroup`

### Build Local

#### 1. Instalar Dependências

```bash
npm install
```

Este comando instala todas as dependências listadas no `package.json`:
- TypeScript compiler
- Jest para testes
- Tipos TypeScript para Node.js

#### 2. Compilar o Projeto

```bash
npm run build
```

**O que acontece:**
- TypeScript Compiler (`tsc`) lê a configuração de `tsconfig.json`
- Compila todos os arquivos `.ts` de `app/src/` para `.js`
- Gera arquivos JavaScript no diretório `dist/`
- Gera source maps para debugging (`.js.map`)
- Verifica tipos e reporta erros de compilação

**Estrutura gerada:**
```
dist/
├── handlers/
│   ├── lambda.js
│   └── lambda.js.map
├── services/
│   ├── EmailParserService.js
│   ├── PdfValidatorService.js
│   └── ...
├── utils/
├── models/
└── interfaces/
```

#### 3. Verificar Build

Após a compilação, você pode verificar se o build foi bem-sucedido:

```bash
# Verificar se o diretório dist foi criado
ls -la dist/

# Testar se o código compilado funciona
npm run invoke:example
```

**Saída esperada:**
```
✓ Código TypeScript compilado com sucesso
✓ Arquivos JavaScript gerados em dist/
✓ Source maps criados para debugging
```

### Preparar Pacote para Deploy

#### 1. Criar Pacote Lambda

Para fazer deploy na AWS, você precisa criar um arquivo ZIP com o código e dependências:

```bash
# Criar diretório temporário para o pacote
mkdir -p lambda-package

# Copiar arquivos compilados
cp -r dist/* lambda-package/

# Copiar package.json (apenas se houver dependências de runtime)
cp package.json lambda-package/

# Se houver dependências de produção, instale-as
cd lambda-package
npm install --production
cd ..

# Criar arquivo ZIP
cd lambda-package
zip -r ../lambda-deployment.zip .
cd ..

# Limpar diretório temporário
rm -rf lambda-package
```

**Resultado:** Arquivo `lambda-deployment.zip` pronto para deploy.

**Tamanho esperado:** ~50KB (sem dependências externas)

#### 2. Validar Pacote

Antes de fazer deploy, valide o conteúdo do pacote:

```bash
# Listar conteúdo do ZIP
unzip -l lambda-deployment.zip

# Verificar tamanho
ls -lh lambda-deployment.zip
```

**Conteúdo esperado:**
```
Archive:  lambda-deployment.zip
  Length      Date    Time    Name
---------  ---------- -----   ----
     1234  2024-03-25 10:00   handlers/lambda.js
      567  2024-03-25 10:00   services/EmailParserService.js
      890  2024-03-25 10:00   services/PdfValidatorService.js
      ...
```

### Deploy na AWS

#### Opção 1: Deploy Manual via AWS CLI

##### 1. Criar IAM Role para Lambda

```bash
# Criar trust policy
cat > trust-policy.json << EOF
{
  "Version": "2012-10-17",
  "Statement": [
    {
      "Effect": "Allow",
      "Principal": {
        "Service": "lambda.amazonaws.com"
      },
      "Action": "sts:AssumeRole"
    }
  ]
}
EOF

# Criar role
aws iam create-role \
  --role-name lambda-processador-emails-role \
  --assume-role-policy-document file://trust-policy.json

# Anexar política para CloudWatch Logs
aws iam attach-role-policy \
  --role-name lambda-processador-emails-role \
  --policy-arn arn:aws:iam::aws:policy/service-role/AWSLambdaBasicExecutionRole
```

##### 2. Criar Lambda Function

```bash
# Obter ARN da role (ajuste para sua conta)
ROLE_ARN=$(aws iam get-role --role-name lambda-processador-emails-role --query 'Role.Arn' --output text)

# Criar função Lambda
aws lambda create-function \
  --function-name processador-emails \
  --runtime nodejs20.x \
  --role $ROLE_ARN \
  --handler handlers/lambda.handler \
  --zip-file fileb://lambda-deployment.zip \
  --timeout 30 \
  --memory-size 256 \
  --description "Lambda para processamento de emails MIME"
```

##### 3. Atualizar Código da Lambda (deploys futuros)

```bash
# Recompilar e reempacotar
npm run build
# ... (repetir passos de empacotamento)

# Atualizar código na AWS
aws lambda update-function-code \
  --function-name processador-emails \
  --zip-file fileb://lambda-deployment.zip
```

##### 4. Testar Lambda na AWS

```bash
# Criar payload de teste
cat > test-event.json << EOF
{
  "mimeContent": "From: test@example.com\nTo: recipient@example.com\nSubject: Test\n\nBody content"
}
EOF

# Invocar Lambda
aws lambda invoke \
  --function-name processador-emails \
  --payload file://test-event.json \
  --cli-binary-format raw-in-base64-out \
  output.json

# Ver resultado
cat output.json
```

#### Opção 2: Deploy com Terraform (Futuro)

> **Nota:** A infraestrutura Terraform está planejada para Task 8. Abaixo está um exemplo de como será:

**Estrutura esperada:**
```
infra/
├── main.tf          # Configuração principal da Lambda
├── variables.tf     # Variáveis configuráveis
├── outputs.tf       # Outputs (ARN, nome, etc.)
└── terraform.tfvars # Valores das variáveis
```

**Exemplo de uso (futuro):**
```bash
cd infra/

# Inicializar Terraform
terraform init

# Ver o plano de execução
terraform plan

# Aplicar infraestrutura
terraform apply

# Ver outputs (ARN da Lambda, etc.)
terraform output
```

**Configuração exemplo (main.tf):**
```hcl
# TODO: Será implementado na Task 8.1
resource "aws_lambda_function" "processador_emails" {
  filename         = "../lambda-deployment.zip"
  function_name    = var.lambda_name
  role            = aws_iam_role.lambda_role.arn
  handler         = "handlers/lambda.handler"
  runtime         = "nodejs20.x"
  timeout         = 30
  memory_size     = 256
  
  environment {
    variables = {
      NODE_ENV = "production"
    }
  }
}
```

### Deploy em Ambiente de Produção

#### Checklist de Deploy

Antes de fazer deploy em produção, verifique:

- [ ] ✅ Todos os testes passando (`npm test`)
- [ ] ✅ Coverage de testes adequado (>90%)
- [ ] ✅ Build sem erros (`npm run build`)
- [ ] ✅ Pacote Lambda criado e validado
- [ ] ✅ Variáveis de ambiente configuradas (se aplicável)
- [ ] ✅ IAM role com permissões mínimas necessárias
- [ ] ✅ CloudWatch Logs habilitado para monitoramento
- [ ] ✅ Timeout configurado adequadamente (30s recomendado)
- [ ] ✅ Memória adequada alocada (256MB mínimo)

#### Configurações Recomendadas

**Timeout:**
- Desenvolvimento: 30 segundos
- Produção: 60 segundos (para emails maiores)

**Memória:**
- Desenvolvimento: 256 MB
- Produção: 512 MB (recomendado para processamento de PDFs)

**Variáveis de Ambiente:**
```bash
# Configurar variáveis na Lambda (se necessário)
aws lambda update-function-configuration \
  --function-name processador-emails \
  --environment Variables="{
    NODE_ENV=production,
    MAX_FILE_SIZE=10485760,
    LOG_LEVEL=info
  }"
```

### Monitoramento e Logs

#### Acessar Logs no CloudWatch

```bash
# Listar log groups
aws logs describe-log-groups --log-group-name-prefix /aws/lambda/processador-emails

# Ver logs recentes
aws logs tail /aws/lambda/processador-emails --follow
```

#### Via Console AWS

1. Acesse AWS Console → Lambda
2. Selecione função `processador-emails`
3. Clique na aba "Monitor"
4. Clique em "View logs in CloudWatch"

#### Métricas Importantes

- **Invocations**: Número de execuções
- **Duration**: Tempo médio de execução
- **Errors**: Taxa de erros
- **Throttles**: Invocações limitadas

### Troubleshooting

#### Erro: "Cannot find module 'handlers/lambda'"

**Causa:** Pacote Lambda não contém arquivos compilados.

**Solução:**
```bash
npm run build
# Reempacotar com arquivos do dist/
```

#### Erro: "Task timed out after 30.00 seconds"

**Causa:** Processamento demorado ou arquivo muito grande.

**Solução:**
```bash
# Aumentar timeout
aws lambda update-function-configuration \
  --function-name processador-emails \
  --timeout 60
```

#### Erro: "Runtime exited with error: signal: killed"

**Causa:** Memória insuficiente.

**Solução:**
```bash
# Aumentar memória
aws lambda update-function-configuration \
  --function-name processador-emails \
  --memory-size 512
```

### Rollback

Se o deploy apresentar problemas:

#### Rollback Manual

```bash
# Listar versões da função
aws lambda list-versions-by-function --function-name processador-emails

# Publicar versão anterior como $LATEST
aws lambda update-function-code \
  --function-name processador-emails \
  --s3-bucket <bucket-backup> \
  --s3-key <versao-anterior>.zip
```

#### Rollback com Terraform

```bash
cd infra/
terraform apply -var="lambda_version=v1.0.0"
```

### Automação de Deploy (CI/CD)

#### Exemplo de workflow (futuro)

```yaml
# .github/workflows/deploy.yml
name: Deploy Lambda

on:
  push:
    branches: [ main ]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v3
      
      - name: Setup Node.js
        uses: actions/setup-node@v3
        with:
          node-version: '20'
      
      - name: Install dependencies
        run: npm ci
      
      - name: Run tests
        run: npm test
      
      - name: Build
        run: npm run build
      
      - name: Package Lambda
        run: |
          mkdir lambda-package
          cp -r dist/* lambda-package/
          cd lambda-package && zip -r ../lambda-deployment.zip .
      
      - name: Deploy to AWS
        env:
          AWS_ACCESS_KEY_ID: ${{ secrets.AWS_ACCESS_KEY_ID }}
          AWS_SECRET_ACCESS_KEY: ${{ secrets.AWS_SECRET_ACCESS_KEY }}
        run: |
          aws lambda update-function-code \
            --function-name processador-emails \
            --zip-file fileb://lambda-deployment.zip
```

### Comandos Úteis de Deploy

```bash
# Verificar status da função
aws lambda get-function --function-name processador-emails

# Listar configuração
aws lambda get-function-configuration --function-name processador-emails

# Ver últimas invocações
aws lambda get-function-event-invoke-config --function-name processador-emails

# Deletar função (cuidado!)
aws lambda delete-function --function-name processador-emails
```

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

## 🧠 O Que Este Projeto Ensina

A analise completa da estrutura revelou varios conceitos e padroes aplicados neste projeto. Abaixo estao os principais aprendizados.

### Padroes de Design Aplicados

#### Strategy Pattern (Armazenamento de Anexos)
O projeto usa o **padrao Strategy** para abstrair o armazenamento de anexos. A interface `IAttachmentStorageStrategy` define o contrato (`save`, `validateConfiguration`), e duas implementacoes concretas atendem a esse contrato:

- **`LocalStorageStrategy`** -- Salva no filesystem local com sanitizacao de nomes (protecao contra path traversal)
- **`S3StorageStrategy`** -- Salva no S3 via `PutObjectCommand` com prefixo opcional

O `StorageStrategySelector` atua como **Factory**, selecionando a estrategia correta baseado em variaveis de ambiente (`ATTACHMENT_BUCKET` tem precedencia sobre `ATTACHMENT_SAVE_DIR`).

#### Pipeline Pattern (Processamento de Anexos)
O `AttachmentSavePipeline` implementa um **pipeline fail-fast**: processa anexos PDF validos em sequencia e interrompe no primeiro erro. A interface generica `IPipeline<TInput, TOutput>` com `execute()`, `addStep()` e `validate()` permite extensao futura (retry, fallback).

#### Facade Pattern (Orquestracao)
O `EmailProcessorService` atua como **Facade**, orquestrando todo o fluxo:
1. Validacao de configuracao
2. Parse do MIME
3. Validacao de PDFs
4. Salvamento via pipeline

O caller ve uma chamada simples (`processEmail()`), sem conhecer a complexidade interna.

#### Dual Entry Points (Lambda + CLI)
O `EmailHandler` suporta dois pontos de entrada (`lambdaHandler` e `process`), ambos validando configuracao antes de processar. O `CliHandler` adiciona formatacao de output para terminal.

### Arquitetura em Camadas

```
Handlers  -->  Services  -->  Utils / Models
   |              |
   |              +--> Pipelines  -->  Strategies (Local / S3)
   |
   +--> ConfigurationValidationService (pre-flight checks)
```

Cada camada tem responsabilidade unica. Dependencias apontam para baixo. Handlers nunca acessam utils diretamente -- passam por services.

### Configuracao Centralizada Para Testes

O modulo `EnvConfig` foi projetado especificamente para **testabilidade**: cada funcao le `process.env` em tempo de execucao (sem cache). Isso permite `jest.mock()` granular por funcao, sem necessidade de mutar `process.env` nos testes.

### Tratamento de Excecoes Estruturado

Hierarquia de excecoes customizadas:
- `NotDownloadPathException` -- Configuracao de armazenamento ausente
- `AttachmentSaveException` -- Falha ao salvar arquivo

Ambas capturam stack trace e carregam metadados estruturados (`storageType`, `missingVariable`, `filename`).

Mensagem padronizada do projeto:
```
"Erro XPTO ocorrido, DEVEMOS lidar com exceção"
```
Esta mensagem e uma **clausula contratual da especificacao** -- nao e arbitraria.

### SDD (Specification-Driven Development)

Este projeto demonstra SDD na pratica:

1. **Especificacao como fonte da verdade** -- Todos os comportamentos rastreiam para `openspec/specs/*/spec.md`
2. **Cenarios estruturados** -- Requisitos usam formato WHEN/THEN/AND com verbos normativos (SHALL, DEVE, MUST)
3. **Testes derivados de specs** -- O agente Coder gera testes a partir dos cenarios da spec, nao do codigo
4. **Mudancas como deltas datados** -- Alteracoes sao arquivadas com data (`2026-03-25-...`, `2026-03-26-...`), criando trilha de auditoria
5. **Se spec esta incompleta, spec e atualizada** -- Nunca se implementa comportamento nao documentado na spec

### Pipeline de Agentes IA (OpenCode)

O projeto configura 5 agentes que implementam o ciclo SDD:

```
Orquestrador  -->  Executor  -->  Coder(s) [paralelo em worktrees]
     |               |
     |               +--> Monitor
     |
     v
  Agregador  [merge + archive]
```

| Agente | Funcao | Temperatura |
|--------|--------|-------------|
| Orquestrador | Extrai tasks das specs, monta board | 0.1 |
| Executor | Gerencia worktrees, despacha Coders | 0.1 |
| Coder | Implementa 1 task, gera tests da spec | 0.2 |
| Agregador | Consolida branches, faz mergeback | 0.1 |
| Monitor | Observa execucao, reporta status | 0.1 |

**Regra fundamental do Coder**: "OpenSpec is the single source of truth, not task.json."

### Estrategia de Testes

| Categoria | Localizacao | Objetivo |
|-----------|-------------|----------|
| Unit | `app/src/**/__tests__/` + `tests/unit/` | Comportamento isolado com mocks |
| Integration | `tests/integration/` | Interacao multi-servico, I/O real |
| E2E | `tests/e2e/` | Pipeline completo: MIME -> arquivo salvo |
| Handler | `tests/handlers/` | Comportamento Lambda/CLI |
| CLI | `tests/cli/` | Invocacao de scripts |

**Padroes de teste**:
- `Arrange/Act/Assert` estrito
- `fs.mkdtemp()` para isolamento de filesystem
- Snapshot/restore de `process.env` por teste
- Factories de dados de teste (`createValidEmailWithPdf()`)

### Arquivo de Configuracao OpenSpec

O `openspec/config.yaml` define o contexto para os agentes IA:
- Stack: TypeScript, Node.js, Terraform, AWS Lambda
- Linguagem dos artefatos: Portugues
- Estrutura obrigatoria de diretorios
- Convencoes de commit

### Specs Ativas

1. **email-processing** -- Parse MIME, extrair headers/body/anexos, persistir PDFs
2. **save-email-attachments** -- Persistencia com selecao de estrategia, fail-fast, limites de tamanho
3. **parse-pipeline** -- Pipeline de parse produzindo `ParsedPayload` tipado
4. **parse-validation-pipeline** -- Pipeline de validacao separado, contrato tipado entre parse/validacao

### Resumo de Conceitos

| Conceito | Onde Aplicado |
|----------|---------------|
| Strategy Pattern | `LocalStorageStrategy`, `S3StorageStrategy`, `StorageStrategySelector` |
| Pipeline Pattern | `AttachmentSavePipeline`, `IPipeline` |
| Facade Pattern | `EmailProcessorService` |
| Factory Pattern | `StorageStrategySelector.createStrategy()` |
| Fail-Fast | Pipeline interrompe no primeiro erro |
| Contract-Driven | Erros padronizados vem da spec |
| SDD | Specs -> Tasks -> Tests -> Code |
| Multi-Agent | Orquestrador -> Executor -> Coder -> Agregador |
| Testability by Design | `EnvConfig` sem cache, mocking granular |

---

## 📄 Licença

MIT

---

**Status**: MVP funcional para processamento local de emails MIME
**Próximos Passos**: Integração SQS, streaming, validação avançada
