## Why

Precisamos garantir que attachments de emails processados pela Lambda sejam salvos fisicamente para permitir auditoria e processamento downstream. Hoje os PDFs só são validados em memória; se o salvamento falhar, o negócio perde o insumo principal.

## What Changes

- Introduzir uma pipeline de salvamento de attachments após parse e validação de PDF.
- Adicionar estratégia de storage configurável (local filesystem e S3) com seleção por ambiente.
- Parametrizar limites de tamanho de attachment via `.env` (valor padrão 10MB), reutilizando o limite em todas as etapas.
- Validar variáveis obrigatórias de ambiente no início da execução da Lambda e lançar `NotDownloadPathException` quando faltarem configs de storage.

## Capabilities

### New Capabilities
- `save-email-attachments`: Define como attachments PDF válidos devem ser persistidos (pipeline, estratégias de storage, validação de limites e variáveis de ambiente).

### Modified Capabilities
- `email-processing`: Ampliar requisito para persistir attachments PDF válidos e falhar se não for possível salvá-los.

## Impact

- Código afetado: handlers de Lambda/CLI, serviços de processamento de email, futura camada de pipelines/estratégias de storage.
- Configuração: novas variáveis `.env` para diretório local, bucket/prefixo S3 e limite de tamanho de attachment.
- Operação em AWS: uso de versionamento de objeto no S3 para lidar com sobrescrita de nomes preservando o filename original.
