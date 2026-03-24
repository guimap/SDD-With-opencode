# Changelog

Todas as mudanças notáveis neste projeto serão documentadas neste arquivo.

O formato é baseado em [Keep a Changelog](https://keepachangelog.com/pt-BR/1.0.0/),
e este projeto adere ao [Versionamento Semântico](https://semver.org/spec/v2.0.0.html).

## [1.0.0] - 2024-03-23

### Adicionado
- Estrutura inicial do projeto Lambda Processador de Emails
- Configuração básica do TypeScript com target ES2020 e module commonjs
- Package.json com scripts para build, test, invoke e linting
- Estrutura de diretórios completa (handlers, services, models, interfaces, repositories, pipelines)
- Configuração do Terraform para deploy na AWS
- Exemplos de arquivos MIME para testes
- Scripts de invocação CLI
- Documentação básica (README, CONTRIBUTING, CODE_OF_CONDUCT)
- Configurações de desenvolvimento (.gitignore, .env.example, .eslintrc, .prettierrc)
- Dockerfile e docker-compose para desenvolvimento local
- Makefile com comandos úteis
- Configuração de testes com Jest
- Licença MIT

### Técnico
- Dependências: @types/node, typescript, eslint, prettier, mime
- Configuração de paths para módulos TypeScript
- Estrutura preparada para extensão futura
- TODOs marcados para evolução do projeto