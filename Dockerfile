FROM public.ecr.aws/lambda/nodejs:18

# Definir diretório de trabalho
WORKDIR /var/task

# Copiar package.json e package-lock.json
COPY package*.json ./

# Instalar dependências
RUN npm ci --only=production

# Copiar código fonte
COPY . .

# Build da aplicação
RUN npm run build

# Comando padrão para Lambda
CMD ["app/src/handlers/EmailHandler.lambdaHandler"]
