## 1. Contrato vetorial e configuracao

- [ ] 1.1 Definir interface `IVectorStoreStrategy` com operacoes de `upsert`, `query`, `delete` e `validateConfiguration`.
- [ ] 1.2 Definir tipos/modelos de entrada e saida do contrato vetorial (payload de embedding, metadata, resultado de similaridade e erros).
- [ ] 1.3 Adicionar mapeamento de variaveis de ambiente vetoriais no modulo de configuracao central (`VECTOR_STORE_TYPE` e parametros obrigatorios por provider).
- [ ] 1.4 Implementar validacao fail-fast de configuracao vetorial na inicializacao do fluxo consumidor.

## 2. Strategy local com banco vetorial em Docker

- [ ] 2.1 Adicionar `docker-compose` para banco vetorial local com healthcheck e porta de acesso padrao.
- [ ] 2.2 Definir persistencia local via volume e documentar como habilitar modo persistente vs efemero.
- [ ] 2.3 Implementar strategy local aderente ao contrato vetorial comum.
- [ ] 2.4 Garantir tratamento explicito de indisponibilidade do banco local (erro de conexao/timeouts) com mensagens diagnosticas.

## 3. Strategy Pinecone para producao

- [ ] 3.1 Implementar strategy Pinecone aderente ao mesmo contrato vetorial comum.
- [ ] 3.2 Validar credenciais e parametros obrigatorios do Pinecone antes de aceitar operacoes vetoriais.
- [ ] 3.3 Normalizar formato de resposta e erro da strategy Pinecone para manter paridade com o contrato comum.

## 4. Selector e integracao com servicos

- [ ] 4.1 Implementar selector/factory de strategy vetorial com base em `VECTOR_STORE_TYPE`.
- [ ] 4.2 Integrar o selector nos servicos consumidores sem acoplamento direto a SDK/provider.
- [ ] 4.3 Garantir comportamento deterministico para configuracao invalida ou provider nao suportado.

## 5. Testes de contrato e robustez

- [ ] 5.1 Criar testes unitarios para selector e validacoes de configuracao vetorial.
- [ ] 5.2 Criar testes de contrato para strategy local cobrindo `upsert`, `query`, `delete` e falhas previsiveis.
- [ ] 5.3 Criar testes de contrato para strategy Pinecone cobrindo `upsert`, `query`, `delete` e falhas previsiveis.
- [ ] 5.4 Adicionar testes de paridade minima entre local e Pinecone para formato de resposta e regras de erro do contrato comum.

## 6. Documentacao operacional

- [ ] 6.1 Atualizar README com fluxo local: subir/parar banco vetorial via Docker Compose e configurar envs.
- [ ] 6.2 Documentar variaveis de ambiente por provider (local e Pinecone), incluindo exemplos em `.env.example`.
- [ ] 6.3 Documentar limites conhecidos e comportamento esperado quando um recurso nao estiver no contrato comum.
