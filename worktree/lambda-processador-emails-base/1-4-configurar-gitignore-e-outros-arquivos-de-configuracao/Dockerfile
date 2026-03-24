# Dockerfile para Lambda Processador de Emails
# Base image otimizada para Lambda
FROM public.ecr.aws/lambda/nodejs:18

# Instalar dependências do sistema necessárias
RUN yum install -y tar gzip && \
    yum clean all && \
    rm -rf /var/cache/yum

# Definir diretório de trabalho
WORKDIR /var/task

# Copiar arquivos de configuração
COPY package*.json ./
COPY tsconfig.json ./

# Instalar dependências
RUN npm ci --only=production

# Copiar código fonte
COPY app/ ./app/
COPY scripts/ ./scripts/

# Compilar TypeScript
RUN npm run build

# Limpar node_modules de desenvolvimento
RUN rm -rf node_modules && \
    npm ci --only=production

# Definir handler (ajuste conforme necessário)
CMD ["dist/app/src/handlers/index.handler"]

# Expor porta para testes locais (opcional)
EXPOSE 8080

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD curl -f http://localhost:8080/health || exit 1