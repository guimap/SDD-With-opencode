## Purpose

Capability de persistência de attachments PDF válidos extraídos de emails processados, com suporte a múltiplas estratégias de storage (Local e S3) e validação de configuração.

## Requirements

### Requirement: Persistir attachments PDF válidos após processamento
O sistema DEVE persistir fisicamente cada attachment que seja PDF e tenha sido considerado válido pela validação de PDF. Deve interromper o processamento caso não consiga salvar.

#### Scenario: Salvar PDF válido no storage configurado
- **WHEN** um email processado contém um attachment PDF válido e o storage está configurado corretamente
- **THEN** o sistema DEVE salvar o arquivo com o nome original, permitindo sobrescrita
- **AND** se o storage for S3, DEVE usar o prefixo configurado e confiar no versionamento para sobrescritas
- **AND** se o storage for local, DEVE salvar no diretório configurado

#### Scenario: Falha ao salvar deve interromper pipeline
- **WHEN** ocorre falha ao salvar o attachment (ex.: falta de permissão, espaço, erro de rede)
- **THEN** o sistema DEVE lançar exceção e interromper o processamento
- **AND** nenhum attachment adicional DEVE ser processado após a falha

### Requirement: Selecionar storage por estratégia configurável
O sistema DEVE escolher a estratégia de storage (Local ou S3) com base nas configurações de ambiente, antes de iniciar o processamento.

#### Scenario: Strategy Local
- **WHEN** a configuração indica uso de filesystem local
- **THEN** o sistema DEVE usar o diretório definido em `ATTACHMENT_SAVE_DIR`
- **AND** DEVE lançar exceção `NotDownloadPathException` se a variável não estiver definida

#### Scenario: Strategy S3
- **WHEN** a configuração indica uso de S3
- **THEN** o sistema DEVE usar o bucket definido em `ATTACHMENT_BUCKET` e prefixo opcional `ATTACHMENT_PREFIX`
- **AND** DEVE lançar exceção `NotDownloadPathException` se o bucket não estiver definido

### Requirement: Validar variáveis obrigatórias antes de processar
O sistema DEVE validar a presença das variáveis obrigatórias de storage no início da execução (Lambda ou CLI) e abortar se estiverem ausentes.

#### Scenario: Variável ausente interrompe execução
- **WHEN** uma variável obrigatória de storage (ex.: `ATTACHMENT_SAVE_DIR` para Local, `ATTACHMENT_BUCKET` para S3) estiver ausente
- **THEN** o sistema DEVE lançar `NotDownloadPathException`
- **AND** DEVE interromper a pipeline antes de parse/validação de attachments

### Requirement: Aplicar limite de tamanho parametrizado a attachments
O sistema DEVE aplicar um limite máximo de tamanho para attachments, definido em `MAX_ATTACHMENT_SIZE_MB` na `.env`, com padrão 10MB quando configurado.

#### Scenario: Attachment dentro do limite permitido
- **WHEN** um attachment PDF válido tem tamanho menor ou igual ao limite configurado
- **THEN** o sistema DEVE considerar o attachment elegível para salvamento

#### Scenario: Attachment excede o limite
- **WHEN** um attachment PDF ultrapassa o limite configurado
- **THEN** o sistema DEVE rejeitar o attachment
- **AND** DEVE interromper o processamento lançando exceção de tamanho excedido
