# Lambda Processador de Emails - Makefile

.PHONY: help install test build clean deploy dev lint format

# Ajuda
help:
	@echo "Comandos disponíveis:"
	@echo "  install     - Instala dependências"
	@echo "  test        - Executa testes"
	@echo "  build       - Build da aplicação"
	@echo "  clean       - Remove arquivos temporários"
	@echo "  deploy      - Deploy para AWS"
	@echo "  dev         - Ambiente de desenvolvimento"
	@echo "  lint        - Executa linter"
	@echo "  format      - Formata código"

# Instalação
install:
	npm ci

# Testes
test:
	npm test

# Build
build:
	npm run build

# Limpeza
clean:
	rm -rf dist/
	rm -rf node_modules/
	rm -rf coverage/

# Deploy
deploy:
	npm run deploy

# Desenvolvimento
dev:
	npm run dev

# Lint
lint:
	npm run lint

# Format
format:
	npm run format

# Invoke local
invoke:
	npm run invoke
