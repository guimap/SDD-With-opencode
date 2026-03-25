## 1. Setup do projeto

- [ ] 1.1 Criar estrutura de diretórios base
- [ ] 1.2 Configurar package.json com scripts e dependências
- [ ] 1.3 Configurar tsconfig.json para TypeScript
- [ ] 1.4 Configurar .gitignore e outros arquivos de configuração

## 2. Estrutura de código base

- [ ] 2.1 Criar diretórios vazios da estrutura app/src/
- [ ] 2.2 Criar arquivos base em cada diretório (.gitkeep ou exemplos)
- [ ] 2.3 Criar interface IPipeline.ts básica
- [ ] 2.4 Criar estrutura de models para email e attachments

## 3. Parser MIME básico

- [x] 3.1 Implementar utilitário para parse de headers MIME
- [ ] 3.2 Implementar extração de corpo de texto do email
- [ ] 3.3 Implementar detecção de attachments multipart
- [ ] 3.4 Implementar extração de metadados de attachments

## 4. Validação de PDF

- [ ] 4.1 Implementar validação de assinatura PDF (%PDF-)
- [ ] 4.2 Adicionar TODO para validação de mime type
- [ ] 4.3 Adicionar TODO para validação de conteúdo PDF
- [ ] 4.4 Implementar limite de tamanho de arquivo (10MB)

## 5. Serviço de processamento de email

- [ ] 5.1 Implementar EmailParserService com parse básico
- [ ] 5.2 Implementar PdfValidatorService com validação básica
- [ ] 5.3 Implementar EmailProcessorService que orquestra o processamento
- [ ] 5.4 Implementar tratamento de exceções com mensagem padrão

## 6. Handler CLI

- [ ] 6.1 Implementar script invoke.js para leitura de arquivos
- [ ] 6.2 Implementar handler CLI que usa os serviços
- [ ] 6.3 Implementar output JSON formatado
- [ ] 6.4 Implementar tratamento de erros com mensagem padrão

## 7. Exemplos e testes

- [x] 7.1 Criar exemplos de arquivos MIME: simple-email.mime
- [x] 7.2 Criar exemplos de arquivos MIME: email-with-pdf.mime
- [x] 7.3 Criar exemplos de arquivos MIME: malformed-email.mime
- [x] 7.4 Adicionar scripts de exemplo no package.json

## 8. Terraform e infraestrutura

- [ ] 8.1 Configurar main.tf com Lambda básica
- [ ] 8.2 Configurar variables.tf com parâmetros
- [ ] 8.3 Configurar outputs.tf
- [ ] 8.4 Configurar IAM role mínima para Lambda

## 9. Documentação

- [ ] 9.1 Criar README.md com estrutura do projeto
- [ ] 9.2 Adicionar seção "Como Usar" com exemplos de comandos
- [ ] 9.3 Adicionar seção "Exemplos" com output esperado
- [ ] 9.4 Adicionar instruções de build e deploy

## 10. Testes e validação

- [ ] 10.1 Testar parser com email simples
- [ ] 10.2 Testar parser com email com PDF
- [ ] 10.3 Testar validação de PDF
- [ ] 10.4 Testar tratamento de erros com email malformado
- [ ] 10.5 Testar CLI com diferentes caminhos de arquivo