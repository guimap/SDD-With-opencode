## Context

Precisamos criar uma estrutura base para uma lambda AWS que processará arquivos de email em formato MIME raw. A lambda será inicialmente testável via CLI localmente, mas arquitetada para futura integração com SQS. O projeto segue a stack TypeScript/Node.js com Terraform para infraestrutura, e deve servir como template para futuras lambdas de processamento.

## Goals / Non-Goals

**Goals:**
- Estrutura de projeto bem organizada seguindo padrão definido (handlers, services, repositories, models, interfaces, pipelines)
- Handler CLI funcional para testes locais com arquivos MIME
- Parser básico de MIME que extrai conteúdo do email e attachments PDF
- Validação mínima de PDF (assinatura básica)
- Tratamento de exceções com mensagem padrão e TODOs para evolução
- Terraform mínimo para deploy da lambda na AWS
- Exemplos completos no README.md
- Scripts de invocação no package.json

**Non-Goals:**
- Integração com SQS (futura fase)
- Processamento streaming (TODO para evolução)
- Validação avançada de PDF (apenas assinatura básica)
- Suporte a múltiplos encodings complexos (apenas UTF-8 inicial)
- Pipeline completo (apenas estrutura básica)
- AWS SDK integration (futura fase)
- Banco de dados ou persistência

## Decisions

**1. Estrutura do projeto:**
- Seguir exatamente a estrutura definida no contexto
- `app/src/` contém toda a lógica da aplicação
- `infra/` contém Terraform para AWS
- `examples/` com arquivos MIME de teste
- `scripts/` com utilitários de CLI

**2. Abordagem de parse MIME:**
- Implementação própria simples inicialmente (não usar biblioteca externa)
- Foco em: headers básicos (From, To, Subject), body texto, attachments PDF
- Assumir UTF-8 encoding inicialmente
- TODO: evoluir para biblioteca dedicada se necessário

**3. Interface CLI:**
- Argumento: path para arquivo .mime/.eml
- Output: JSON formatado no console
- Scripts no package.json: `invoke`, `invoke:example`
- Handler CLI reutiliza mesma lógica do handler Lambda

**4. Tratamento de exceções:**
- Catch genérico com mensagem padrão: "Erro XPTO ocorrido, DEVEMOS lidar com exceção"
- TODO explícito no código para melhorar tratamento
- Log do erro original para debugging

**5. Validação de PDF:**
- Verificar assinatura básica (%PDF-)
- TODO: implementar validação de mime type
- TODO: implementar validação de conteúdo PDF

**6. Processamento in-memory:**
- Adequado para baixa volumetria inicial
- TODO: implementar streaming para emails grandes
- Limite de tamanho: 10MB inicialmente

**7. Terraform:**
- Configuração mínima para Lambda
- IAM role básica
- TODO: evoluir para SQS trigger, CloudWatch logs, etc.

## Risks / Trade-offs

**Risco 1: Parse MIME limitado**
- **Risco**: Implementação própria pode não cobrir casos complexos (encodings múltiplos, MIME nested)
- **Mitigação**: Focar nos casos básicos, adicionar TODO para evoluir com biblioteca

**Risco 2: Processamento in-memory**
- **Risco**: Emails grandes podem estourar memória
- **Mitigação**: Limite de 10MB, TODO para streaming

**Risco 3: Validação de PDF insuficiente**
- **Risco**: PDFs maliciosos podem passar
- **Mitigação**: TODO explícito, isolar processamento, considerar sandbox no futuro

**Risco 4: Tratamento de erros básico**
- **Risco**: Dificuldade de debugging em produção
- **Mitigação**: TODO para logs estruturados, métricas, dead letter queue (futuro)

**Trade-off: Simplicidade vs. Robustez**
- Escolhemos simplicidade inicial para MVP
- TODOs marcam pontos de evolução
- Estrutura preparada para crescimento

**Trade-off: CLI vs. Lambda**
- Foco em CLI primeiro para desenvolvimento rápido
- Mesma interface será usada no handler Lambda
- Facilita testes locais antes do deploy