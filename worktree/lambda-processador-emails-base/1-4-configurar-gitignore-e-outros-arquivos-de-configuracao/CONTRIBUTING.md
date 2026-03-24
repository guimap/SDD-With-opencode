# Guia de Contribuição

Obrigado por considerar contribuir com o Lambda Processador de Emails! Este documento fornece diretrizes e informações para contribuir com o projeto.

## Código de Conduta

Este projeto e todos os participantes estão sujeitos ao nosso [Código de Conduta](CODE_OF_CONDUCT.md). Ao participar, espera-se que você mantenha este código.

## Como Contribuir

### 1. Reportar Bugs

Antes de criar um relatório de bug, verifique se o bug já foi reportado procurando nos [Issues](https://github.com/your-org/lambda-processador-emails/issues).

Se você está criando um novo relatório de bug, inclua:

- **Descrição clara e concisa** do bug
- **Passos para reproduzir** o problema
- **Comportamento esperado** vs **Comportamento atual**
- **Capturas de tela** (se aplicável)
- **Ambiente**: Node.js version, OS, etc.

### 2. Sugerir Melhorias

Sugestões de melhorias são bem-vindas! Ao sugerir uma melhoria:

- Use um título claro e descritivo
- Forneça uma descrição detalhada da funcionalidade sugerida
- Explique por que esta melhoria seria útil
- Liste possíveis implementações ou soluções alternativas

### 3. Pull Requests

1. **Fork** o repositório
2. **Crie uma branch** para sua feature (`git checkout -b feature/amazing-feature`)
3. **Commit suas mudanças** (`git commit -m 'feat: add amazing feature'`)
4. **Push para a branch** (`git push origin feature/amazing-feature`)
5. **Abra um Pull Request**

#### Convenções de Commit

Seguimos o [Conventional Commits](https://www.conventionalcommits.org/):

- `feat:` Nova funcionalidade
- `fix:` Correção de bug
- `docs:` Documentação
- `style:` Formatação, ponto e vírgula, etc.
- `refactor:` Refatoração de código
- `test:` Adição ou correção de testes
- `chore:` Atualização de tarefas de build, configuração, etc.

#### Padrões de Código

- Siga o estilo de código existente
- Execute `npm run lint` antes de commitar
- Execute `npm test` para garantir que todos os testes passem
- Adicione testes para novas funcionalidades
- Atualize a documentação conforme necessário

## Ambiente de Desenvolvimento

### Pré-requisitos

- Node.js 18.x ou superior
- npm 8.x ou superior
- TypeScript 5.x
- AWS CLI (para deploy)

### Configuração

1. Clone o repositório:
   ```bash
   git clone https://github.com/your-org/lambda-processador-emails.git
   cd lambda-processador-emails
   ```

2. Instale dependências:
   ```bash
   npm ci
   ```

3. Configure variáveis de ambiente:
   ```bash
   cp .env.example .env
   # Edite .env com suas configurações
   ```

4. Execute os testes:
   ```bash
   npm test
   ```

### Scripts Úteis

- `npm run build` - Compila TypeScript
- `npm run test` - Executa testes
- `npm run lint` - Executa ESLint
- `npm run format` - Formata código com Prettier
- `npm run invoke` - Executa lambda localmente
- `npm run invoke:example` - Executa com exemplo padrão

## Estrutura do Projeto

```
lambda-processador-emails/
├── app/src/           # Código fonte da aplicação
│   ├── handlers/      # Handlers Lambda
│   ├── services/      # Lógica de negócio
│   ├── models/        # Modelos de dados
│   ├── interfaces/    # Interfaces TypeScript
│   ├── repositories/  # Acesso a dados
│   └── pipelines/     # Pipelines de processamento
├── infra/             # Configuração Terraform
├── examples/          # Arquivos de exemplo
├── scripts/           # Scripts utilitários
└── tests/             # Testes
```

## Testes

- **Testes Unitários**: Testam unidades individuais de código
- **Testes de Integração**: Testam integração entre componentes
- **Testes End-to-End**: Testam fluxos completos

Execute todos os testes:
```bash
npm test
```

Execute testes com cobertura:
```bash
npm test -- --coverage
```

## Deploy

### Local
```bash
npm run invoke -- examples/simple-email.mime
```

### AWS Lambda
```bash
cd infra
terraform init
terraform plan
terraform apply
```

## Perguntas Frequentes

### Como adicionar um novo parser MIME?
1. Crie uma nova classe em `app/src/services/`
2. Implemente a interface correspondente
3. Adicione testes
4. Atualize o `EmailProcessorService`

### Como adicionar uma nova validação de PDF?
1. Estenda o `PdfValidatorService`
2. Adicione o método de validação
3. Atualize os testes
4. Atualize a documentação

### Como configurar variáveis de ambiente para produção?
1. Use AWS Systems Manager Parameter Store
2. Ou configure no arquivo `.env` (apenas desenvolvimento)
3. Documente novas variáveis no `.env.example`

## Suporte

- [Documentação](README.md)
- [Issues](https://github.com/your-org/lambda-processador-emails/issues)
- [Discussions](https://github.com/your-org/lambda-processador-emails/discussions)

## Licença

Ao contribuir, você concorda que suas contribuições serão licenciadas sob a [Licença MIT](LICENSE).