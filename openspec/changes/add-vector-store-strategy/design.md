## Context

O projeto atual processa emails MIME e ja adota o padrao Strategy para persistencia de attachments (Local/S3), com selecao baseada em variaveis de ambiente. Nao existe ainda uma capacidade vetorial para armazenar embeddings e executar busca por similaridade, e a equipe quer um fluxo de desenvolvimento local sem dependencia de cloud, mas com caminho claro para producao.

O requisito de negocio e usar banco vetorial local em Docker durante desenvolvimento e, em ambiente produtivo, usar provider gerenciado (Pinecone). A mudanca precisa preservar desacoplamento, permitir troca por configuracao e evitar lock-in de operacoes especificas de um provider.

## Goals / Non-Goals

**Goals:**
- Definir um contrato vetorial unico para operacoes essenciais: upsert, query por similaridade, delete e validacao de configuracao.
- Introduzir selecao de strategy vetorial por ambiente/configuracao, com backend local em Docker e backend Pinecone para producao.
- Garantir que o comportamento funcional esperado seja consistente entre local e producao para o conjunto minimo de operacoes.
- Documentar parametros de configuracao para reduzir erro operacional e facilitar onboarding.

**Non-Goals:**
- Nao implementar re-ranking, hibrido lexical+vetorial ou features avancadas especificas de provider nesta mudanca.
- Nao definir padrao definitivo de geracao de embeddings (modelo, custo, latencia) alem do necessario para suportar o contrato vetorial.
- Nao introduzir multi-cloud de providers gerenciados alem de Pinecone nesta etapa.

## Decisions

1. **Abstracao por Strategy vetorial**
   - Decisao: criar uma interface dedicada para operacoes vetoriais e implementar strategies concretas para local e Pinecone.
   - Racional: segue padrao ja consolidado no projeto, reduz acoplamento e facilita testes.
   - Alternativas consideradas:
     - Acoplar direto a um SDK unico (rejeitada por lock-in e baixa portabilidade).
     - Adapter em camada de repository sem interface explicita (rejeitada por menor clareza de contrato).

2. **Provider local via banco vetorial em Docker Compose**
   - Decisao: usar um banco vetorial local executado em container para desenvolvimento.
   - Racional: ambiente reproduzivel, setup rapido e operacao offline/local.
   - Alternativas consideradas:
     - Mock em memoria apenas (rejeitada por baixa fidelidade operacional).
     - Postgres+pgvector imediato (adiada para evitar ampliar escopo de dados relacionais agora).

3. **Provider produtivo via Pinecone**
   - Decisao: strategy de producao usa Pinecone com selecao por env.
   - Racional: reduz operacao de infraestrutura e atende objetivo de escalar com servico gerenciado.
   - Alternativas consideradas:
     - Hospedar o mesmo banco local em producao (rejeitada por maior custo operacional).
     - Introduzir multiplos providers ja nesta mudanca (rejeitada por complexidade inicial).

4. **Contrato minimo e paridade de comportamento**
   - Decisao: limitar o contrato a operacoes comuns entre providers e tratar recursos avancados como futuros incrementos.
   - Racional: reduz divergencia semantica entre ambientes e simplifica testes de contrato.
   - Alternativas consideradas:
     - Expor todas as capacidades do Pinecone na interface (rejeitada por quebrar neutralidade).

5. **Selecao por configuracao com fail-fast**
   - Decisao: o sistema MUST validar variaveis obrigatorias no inicio e falhar com erro explicito quando configuracao estiver incompleta.
   - Racional: evita falhas tardias em runtime e melhora diagnostico.
   - Alternativas consideradas:
     - Fallback silencioso entre providers (rejeitada por imprevisibilidade).

## Risks / Trade-offs

- [Divergencia de semantica de busca entre providers] -> Mitigacao: definir contrato minimo normativo e testes de contrato por strategy.
- [Inconsistencia de schema/dimensionalidade de embedding entre ambientes] -> Mitigacao: parametrizar dimensao/colecao e validar na inicializacao.
- [Friccao de setup local com containers] -> Mitigacao: documentar fluxo de bootstrap e healthcheck no README.
- [Custos ou limites operacionais no Pinecone] -> Mitigacao: expor limites/configs por env e monitorar uso antes de ampliar escopo.
- [Acoplamento acidental a feature exclusiva de provider] -> Mitigacao: concentrar chamadas em interface unica e bloquear uso de APIs especificas fora da strategy.

## Migration Plan

1. Introduzir contrato vetorial e selector sem remover fluxos atuais.
2. Adicionar strategy local e ambiente Docker para desenvolvimento.
3. Adicionar strategy Pinecone com validacao de env para producao.
4. Conectar servicos consumidores ao contrato vetorial mantendo compatibilidade retroativa.
5. Executar testes de contrato para confirmar paridade minima entre strategies.
6. Rollback: retornar selector para modo desabilitado (sem uso vetorial) ou fixar strategy local enquanto incidentes sao analisados.

## Open Questions

- Qual banco vetorial local sera padronizado inicialmente (ex.: Qdrant) para maximizar aderencia ao contrato?
- Namespace/multi-tenant entra agora ou em mudanca futura?
- O fluxo de embeddings sera sincronico no mesmo processo ou assinado para pipeline assincroma?
- Quais metricas de observabilidade (latencia, recall, erro por provider) entram ja nesta etapa?
