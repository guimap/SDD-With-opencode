## Why

A etapa de parse e validacao estao acopladas em um unico arquivo de pipeline, dificultando evolucao, testes separados e reuso de etapas. Separar em uma pipeline tambem para validacao reduz risco de regressao e facilita auditoria de regras.

## What Changes

- Introduzir uma pipeline dedicada para validacao, desacoplada do parse.
- Manter a pipeline de parse isolada, com fronteira clara entre extração de dados e validacao.
- Orquestrar execucao em cadeia (parse -> validacao) preservando observabilidade e erros contextualizados.
- Ajustar interfaces/pipelines para suportar composicao de etapas com contratos bem definidos.

## Capabilities

### New Capabilities
- `parse-validation-pipeline`: Define separacao entre pipelines de parse e validacao, com execucao encadeada e observabilidade.

### Modified Capabilities
- `parse-pipeline`: Requerimentos passam a incluir exportacao de resultados em formato consumivel pela pipeline de validacao.

## Impact

- Pastas `app/src/pipelines/` para criar pipeline dedicada de validacao e ajustar contratos existentes.
- Possivel ajuste em `interfaces` e `services` que consomem o resultado de parse e validacao.
- Logs/metricas para erros de validacao separados dos de parse.
