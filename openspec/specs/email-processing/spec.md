## Purpose

Capability de processamento de arquivos de email em formato MIME raw, incluindo extração de conteúdo, headers, attachments e persistência de PDFs válidos.

## Requirements

### Requirement: Processar arquivos de email MIME raw
O sistema DEVE processar arquivos de email em formato MIME raw, extraindo conteúdo e attachments, e DEVE persistir os attachments PDF válidos conforme configuração de storage.

#### Scenario: Processar email simples com texto
- **WHEN** o sistema recebe um arquivo MIME contendo email com corpo de texto
- **THEN** o sistema DEVE extrair os headers (From, To, Subject)
- **AND** o sistema DEVE extrair o corpo do email em texto plano

#### Scenario: Processar email com attachment PDF
- **WHEN** o sistema recebe um arquivo MIME contendo email com attachment PDF
- **THEN** o sistema DEVE identificar o attachment como PDF
- **AND** o sistema DEVE extrair metadados do attachment (filename, size)
- **AND** o sistema DEVE validar a assinatura básica do PDF (%PDF-)
- **AND** se o PDF for considerado válido e dentro do limite configurado, o sistema DEVE salvá-lo usando a estratégia de storage configurada
- **AND** se falhar ao salvar, DEVE lançar exceção e interromper o processamento

#### Scenario: Lidar com email malformado
- **WHEN** o sistema recebe um arquivo MIME malformado
- **THEN** o sistema DEVE lançar exceção com mensagem "Erro XPTO ocorrido, DEVEMOS lidar com exceção"
- **AND** o sistema DEVE incluir detalhes do erro no output
