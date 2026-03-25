## Context

Estado atual: parse e validacao acontecem em um unico arquivo de pipeline, dificultando manutencao, testes unitarios separados e observabilidade granular. Queremos separar parse e validacao em pipelines compostas, com contratos claros e erros rastreaveis por etapa.
Restricoes: manter arquitetura em `app/src/pipelines/` seguindo interfaces existentes (`IPipeline.ts`) e composicao por implementacoes em subpastas. Stack TypeScript/Node em Lambdas AWS. Evitar mudancas de infra.

## Goals / Non-Goals

**Goals:**
- Desacoplar parse e validacao em pipelines distintas, com execucao encadeada.
- Definir contratos entre parse -> validacao (inputs/outputs tipados) e tratamento de erros contextualizado.
- Facilitar testes isolados de parse e de validacao.
- Garantir observabilidade separada (logs/metricas) por etapa.

**Non-Goals:**
- Reescrever logica de negocio existente além da separacao de pipelines.
- Alterar infraestrutura ou provedores (permanecemos em AWS Lambda/Terraform).
- Introduzir novos bancos ou mudancas de persistencia.

## Decisions

- **Separacao em duas pipelines**: Manter `pipeline-type-<parse>` para parse e criar `pipeline-type-<validation>` para validacao, ambas implementando `IPipeline`. Racional: reduz acoplamento e permite evoluir cada etapa.
- **Contrato intermediario**: Output do parse sera um objeto tipado exportado em `models/` (ex.: `ParsedPayload`), armazenado em `interfaces` ou `models` conforme padrão, para consumo pela pipeline de validacao. Racional: fronteira clara e reutilizavel.
- **Orquestracao**: Handler/servico chamara parse e, em sucesso, invocara validacao passando o resultado; falhas de parse interrompem o fluxo. Racional: evitar validacao sobre dados invalidos.
- **Observabilidade**: Incluir logs/metricas separados para parse e validacao (ex.: `parse_success`, `parse_failure`, `validation_failure`), preservando contexto de correlacao. Racional: depuracao mais rapida.
- **Erros tipados**: Padronizar erros de validacao com codigo/mensagem estruturada (ex.: `ValidationError` com lista de violacoes). Racional: resposta previsivel e auditoria.

## Risks / Trade-offs

- [Duplicacao temporaria] → Mitigar revisando se alguma logica pode ser compartilhada em `services` ou helpers para evitar divergencia.
- [Contratos incorretos] → Mitigar com tipos fortes em `models/interfaces` e testes unitarios em ambas as pipelines.
- [Observabilidade parcial] → Mitigar padronizando chaves de log/metricas e adicionando cobertura de testes para caminhos de erro.

## Migration Plan

- Introduzir modelo intermediario e tipos compartilhados sem remover codigo existente.
- Criar pipeline de validacao e ajustar chamada do handler/servico para encadear parse -> validacao.
- Mover/ajustar testes para cobrir execucao isolada e encadeada.
- Habilitar logs/metricas separados; monitorar em ambiente de teste; rollback simples: reverter para pipeline unica.

## Open Questions

- Quais campos mínimos o parse deve sempre fornecer para validacao (ex.: ids normalizados, timestamps)?
