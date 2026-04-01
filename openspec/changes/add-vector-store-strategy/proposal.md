## Why

Precisamos viabilizar busca semantica local de forma simples durante desenvolvimento, sem dependencias de cloud, e manter um caminho claro para producao com provider gerenciado. Hoje nao existe uma abstracao de banco vetorial no projeto, o que dificulta evolucao gradual entre ambiente local e produtivo.

## What Changes

- Introduzir uma capacidade de armazenamento vetorial com Strategy para desacoplar o uso da aplicacao do provider concreto.
- Definir estrategia local baseada em banco vetorial executado via Docker Compose para uso exclusivo em desenvolvimento.
- Definir estrategia de producao baseada em provider gerenciado (Pinecone), selecionada por configuracao de ambiente.
- Padronizar contrato minimo de operacoes vetoriais (upsert, query de similaridade, delete e validacao de configuracao).
- Documentar variaveis de ambiente e regras de selecao de strategy para reduzir risco de divergencia entre local e producao.

## Capabilities

### New Capabilities
- `vector-store-strategy`: Define o contrato e a selecao de strategy para persistencia e consulta vetorial, com backend local em Docker e backend de producao via Pinecone.

### Modified Capabilities
- Nenhuma.

## Impact

- Codigo afetado: camadas de services/interfaces/config para selecao e uso da strategy vetorial.
- Infra local: novo `docker-compose` para subir banco vetorial local com persistencia opcional.
- Configuracao: novas variaveis de ambiente para tipo de provider vetorial e parametros de conexao (local e Pinecone).
- Operacao: desenvolvimento offline/local mais previsivel e migracao para producao orientada por configuracao.
