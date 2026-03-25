## Context

- Lambda e CLI já processam emails: parse, validação de tamanho/encoding, validação básica de PDFs (assinatura, MIME, tamanho).
- Não existe persistência física dos attachments; o negócio exige salvar PDFs válidos ou falhar.
- Ambiente alvo: AWS Lambda (FS efêmero, 512MB em `/tmp`) e execução local; queremos strategy para storage (local FS vs S3), com overwrite permitido e versionamento no S3.
- Limite de tamanho atual é 10MB hardcoded; será parametrizado via `.env` e aplicado a attachments.
- Variáveis obrigatórias devem ser validadas no início da execução; ausência de caminho/bucket deve lançar `NotDownloadPathException`.

## Goals / Non-Goals

**Goals:**
- Persistir somente attachments PDF válidos após validação, mantendo o filename original e sobrescrevendo quando necessário.
- Interromper a pipeline se salvamento falhar ou se o attachment for inválido.
- Introduzir strategy de storage configurável (Local FS, S3) escolhida por ambiente/config.
- Parametrizar o limite de tamanho de attachment em `.env` (default 10MB) e reutilizar na validação.
- Validar envs obrigatórias no início da Lambda/CLI, lançando `NotDownloadPathException` quando faltar config de storage.

**Non-Goals:**
- Não suportar formatos além de PDF nesta mudança.
- Não implementar retenção/expurgo de arquivos no storage.
- Não alterar fluxo de validação de conteúdo PDF além das checagens já existentes.

## Decisions

- Pipeline em 3 etapas sequenciais: Parse → PDF Validate → Attachment Save. Erros interrompem.
- Strategy de storage: interface comum; implementações Local (diretório de `.env`) e S3 (bucket/prefix). Seleção por config/ambiente.
- Overwrite permitido: no S3 confiar em versionamento do bucket; no FS local sobrescrever arquivo existente.
- Naming: usar filename original; sanitizar para evitar path traversal.
- Limite de tamanho: usar `MAX_ATTACHMENT_SIZE_MB` da `.env`; fallback para 10MB se definido como default explícito. Aplicar na validação de PDF e no salvamento.
- Variáveis obrigatórias: Local exige `ATTACHMENT_SAVE_DIR`; S3 exige `ATTACHMENT_BUCKET` (prefix opcional). Ausência gera `NotDownloadPathException` antes de processar.

## Risks / Trade-offs

- [Sobrescrita local sem versionamento] → Aceito; ambiente local controlado. Mitigação: nomes sanitizados e awareness de perda de versão.
- [Espaço insuficiente em `/tmp` na Lambda] → Mitigação: só salvar PDFs válidos e respeitar limite; uso de S3 evita uso de disco local.
- [Colisão de nomes] → Aceito; no S3 versionamento lida; local sobrescreve. Pode-se evoluir para sufixar UUID se necessário.
- [Performance/timeout em IO] → PDFs pequenos (<=10MB) e número limitado de attachments; risco baixo.
- [Env faltando em produção] → Mitigação: validação early e exceção explícita (`NotDownloadPathException`).
