# Política de Segurança

## Relatando uma Vulnerabilidade

A equipe do Lambda Processador de Emails leva a segurança a sério. Se você acredita que encontrou uma vulnerabilidade de segurança em nosso projeto, agradecemos sua ajuda em divulgá-la para nós de forma responsável.

### Como Reportar

Por favor, **NÃO** crie um issue público para reportar vulnerabilidades de segurança.

Em vez disso, envie um e-mail para [INSERIR ENDEREÇO DE E-MAIL DE SEGURANÇA] com os seguintes detalhes:

- **Descrição da vulnerabilidade**: Uma descrição clara e concisa do problema
- **Passos para reproduzir**: Instruções detalhadas para reproduzir a vulnerabilidade
- **Impacto potencial**: Como a vulnerabilidade pode ser explorada e quais os possíveis impactos
- **Sugestões de correção**: Se você tiver sugestões para corrigir o problema
- **Informações de contato**: Seu nome e informações de contato (opcional)

### O que Esperar

- **Resposta inicial**: Você receberá uma confirmação de recebimento dentro de 48 horas
- **Avaliação**: Nossa equipe avaliará o relatório e determinará a gravidade
- **Atualizações**: Manteremos você informado sobre o progresso
- **Créditos**: Se desejar, daremos crédito pela descoberta (após a correção)

## Processo de Divulgação

Seguimos um processo de divulgação responsável:

1. **Reporte confidencial**: O relator envia detalhes para nossa equipe de segurança
2. **Confirmação**: Confirmamos o recebimento e avaliamos o relatório
3. **Investigação**: Investigamos a vulnerabilidade e desenvolvemos uma correção
4. **Correção**: Implementamos e testamos a correção
5. **Divulgação**: Publicamos um aviso de segurança e damos crédito ao relator
6. **Lançamento**: Lançamos a versão corrigida

## Política de Recompensas

Atualmente, não oferecemos um programa de recompensas por bugs (bug bounty). No entanto, reconhecemos publicamente os pesquisadores de segurança que nos ajudam a melhorar a segurança do projeto.

## Áreas de Preocupação

### Processamento de Arquivos
- O sistema processa arquivos MIME de fontes não confiáveis
- Implementa validação básica de PDF (%PDF- signature)
- Limite de tamanho de arquivo: 10MB
- **TODO**: Implementar validação mais robusta de PDF

### Dependências
- Mantemos dependências atualizadas
- Monitoramos vulnerabilidades em dependências
- Usamos `npm audit` para verificação de segurança

### Configuração
- Credenciais AWS nunca devem ser commitadas
- Use variáveis de ambiente para configurações sensíveis
- Siga o princípio do menor privilégio para permissões IAM

## Boas Práticas de Segurança

### Para Desenvolvedores
1. **Nunca commit credenciais**: Use variáveis de ambiente ou AWS Secrets Manager
2. **Valide entradas**: Sempre valide e sanitize entradas de usuário
3. **Princípio do menor privilégio**: Conceda apenas as permissões necessárias
4. **Mantenha dependências atualizadas**: Execute `npm audit` regularmente
5. **Use HTTPS**: Sempre use conexões seguras

### Para Usuários
1. **Mantenha o software atualizado**: Sempre use a versão mais recente
2. **Proteja credenciais AWS**: Use IAM roles com permissões mínimas
3. **Monitore logs**: Configure CloudWatch Logs para monitoramento
4. **Audite permissões**: Revise regularmente as permissões IAM
5. **Use VPC quando possível**: Isole a Lambda em uma VPC quando apropriado

## Vulnerabilidades Conhecidas

### PDF Processing
- **Status**: Conhecido, mitigado parcialmente
- **Descrição**: Validação básica de PDF apenas verifica assinatura
- **Mitigação**: Limite de tamanho de arquivo, processamento isolado
- **Plano**: Implementar validação de conteúdo PDF (TODO)

### MIME Parsing
- **Status**: Conhecido, monitorado
- **Descrição**: Parser próprio pode ter vulnerabilidades
- **Mitigação**: Limites de tamanho, tratamento de exceções
- **Plano**: Avaliar bibliotecas MIME maduras (TODO)

### Memory Limits
- **Status**: Conhecido, mitigado
- **Descrição**: Processamento in-memory pode ser explorado
- **Mitigação**: Limite de 10MB por arquivo
- **Plano**: Implementar streaming (TODO)

## Contato

Para questões de segurança, entre em contato: [INSERIR ENDEREÇO DE E-MAIL DE SEGURANÇA]

Para outras questões, use os [Issues do GitHub](https://github.com/your-org/lambda-processador-emails/issues).

## Atualizações

Esta política pode ser atualizada periodicamente. A versão mais recente estará sempre disponível no repositório.