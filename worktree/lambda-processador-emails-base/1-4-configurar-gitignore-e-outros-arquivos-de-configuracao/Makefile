# Makefile para Lambda Processador de Emails
# Comandos úteis para desenvolvimento e deploy

.PHONY: help install build test clean lint format invoke invoke-example terraform-init terraform-plan terraform-apply

# Cores para output
GREEN=\033[0;32m
YELLOW=\033[1;33m
NC=\033[0m # No Color

help: ## Mostra esta ajuda
	@echo "Comandos disponíveis:"
	@grep -E '^[a-zA-Z_-]+:.*?## .*$$' $(MAKEFILE_LIST) | sort | awk 'BEGIN {FS = ":.*?## "}; {printf "$(GREEN)%-20s$(NC) %s\n", $$1, $$2}'

install: ## Instala dependências
	@echo "$(YELLOW)Instalando dependências...$(NC)"
	npm ci

build: ## Compila o projeto TypeScript
	@echo "$(YELLOW)Compilando TypeScript...$(NC)"
	npm run build

test: ## Executa testes
	@echo "$(YELLOW)Executando testes...$(NC)"
	npm test

clean: ## Limpa arquivos gerados
	@echo "$(YELLOW)Limpando arquivos gerados...$(NC)"
	npm run clean

lint: ## Executa linting
	@echo "$(YELLOW)Executando ESLint...$(NC)"
	npm run lint

format: ## Formata código com Prettier
	@echo "$(YELLOW)Formatando código...$(NC)"
	npm run format

invoke: ## Executa a lambda localmente (forneça arquivo como ARG, ex: make invoke ARG=examples/simple-email.mime)
	@echo "$(YELLOW)Executando lambda localmente...$(NC)"
	@if [ -z "$(ARG)" ]; then \
		echo "Uso: make invoke ARG=caminho/para/arquivo.mime"; \
		exit 1; \
	fi
	npm run invoke -- $(ARG)

invoke-example: ## Executa com exemplo padrão
	@echo "$(YELLOW)Executando com exemplo padrão...$(NC)"
	npm run invoke:example

terraform-init: ## Inicializa Terraform
	@echo "$(YELLOW)Inicializando Terraform...$(NC)"
	cd infra && terraform init

terraform-plan: ## Mostra plano do Terraform
	@echo "$(YELLOW)Gerando plano do Terraform...$(NC)"
	cd infra && terraform plan

terraform-apply: ## Aplica configuração do Terraform
	@echo "$(YELLOW)Aplicando configuração do Terraform...$(NC)"
	cd infra && terraform apply -auto-approve

docker-build: ## Constrói imagem Docker
	@echo "$(YELLOW)Construindo imagem Docker...$(NC)"
	docker build -t lambda-processador-emails .

docker-run: ## Executa container Docker
	@echo "$(YELLOW)Executando container Docker...$(NC)"
	docker run --rm -v $(PWD)/examples:/app/examples lambda-processador-emails npm run invoke:example

setup: install build ## Configura ambiente completo
	@echo "$(GREEN)✓ Ambiente configurado com sucesso!$(NC)"

all: clean install build test lint ## Executa pipeline completo