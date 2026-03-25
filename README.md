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

> **Nota**: Instruções detalhadas de uso serão adicionadas na Task 9.2

Comandos básicos disponíveis:

```bash
# Compilar o projeto
npm run build

# Executar testes
npm test

# Executar testes em modo watch
npm run test:watch

# Gerar coverage de testes
npm run test:coverage
```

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
