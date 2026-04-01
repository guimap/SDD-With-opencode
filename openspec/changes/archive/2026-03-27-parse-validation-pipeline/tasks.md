## 1. Modelos e contratos

- [ ] 1.1 Criar modelo `ParsedPayload` em `app/src/models/` com campos obrigatorios (ids, timestamps, origem)
- [ ] 1.2 Definir interfaces de contrato entre parse e validacao em `app/src/interfaces/` (payload, erros tipados)

## 2. Pipeline de parse

- [ ] 2.1 Ajustar pipeline existente para produzir `ParsedPayload` conforme contrato e retornar erro detalhado quando incompleto
- [ ] 2.2 Atualizar logs/metricas de parse para incluir correlacao e `parse_duration`

## 3. Pipeline de validacao

- [ ] 3.1 Criar nova pipeline de validacao em `app/src/pipelines/<validation>/implementation.ts` implementando `IPipeline`
- [ ] 3.2 Implementar validacoes usando `ParsedPayload`, retornando `ValidationError` com lista de violacoes
- [ ] 3.3 Adicionar logs/metricas especificas (`validation_success`, `validation_failure`, `validation_duration`)

## 4. Orquestracao e handlers

- [ ] 4.1 Atualizar handler/servico para encadear parse -> validacao, interrompendo em falha de parse
- [ ] 4.2 Garantir propagacao de correlacao em logs e respostas de erro

## 5. Testes

- [ ] 5.1 Criar/atualizar testes unitarios para parse isolado (sucesso/falha)
- [ ] 5.2 Criar testes unitarios para pipeline de validacao (sucesso, erros estruturados)
- [ ] 5.3 Criar testes de integracao para fluxo encadeado parse -> validacao
