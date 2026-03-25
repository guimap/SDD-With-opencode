## ADDED Requirements

### Requirement: Processar arquivos de email MIME raw
O sistema DEVE processar arquivos de email em formato MIME raw, extraindo conteúdo e attachments.

#### Scenario: Processar email simples com texto
- **WHEN** o sistema recebe um arquivo MIME contendo email com corpo de texto
- **THEN** o sistema DEVE extrair os headers (From, To, Subject)
- **AND** o sistema DEVE extrair o corpo do email em texto plano

#### Scenario: Processar email com attachment PDF
- **WHEN** o sistema recebe um arquivo MIME contendo email com attachment PDF
- **THEN** o sistema DEVE identificar o attachment como PDF
- **AND** o sistema DEVE extrair metadados do attachment (filename, size)
- **AND** o sistema DEVE validar a assinatura básica do PDF (%PDF-)

#### Scenario: Lidar com email malformado
- **WHEN** o sistema recebe um arquivo MIME malformado
- **THEN** o sistema DEVE lançar exceção com mensagem "Erro XPTO ocorrido, DEVEMOS lidar com exceção"
- **AND** o sistema DEVE incluir detalhes do erro no output

### Requirement: Validar formato de email
O sistema DEVE validar aspectos básicos do formato do email.

#### Scenario: Validar tamanho máximo do email
- **WHEN** o sistema recebe um arquivo MIME maior que 10MB
- **THEN** o sistema DEVE rejeitar o processamento
- **AND** o sistema DEVE retornar erro indicando limite excedido

#### Scenario: Validar encoding do arquivo
- **WHEN** o sistema recebe um arquivo MIME com encoding diferente de UTF-8
- **THEN** o sistema DEVE tentar ler como UTF-8
- **AND** se falhar, o sistema DEVE retornar erro de encoding

### Requirement: Extrair metadados do email
O sistema DEVE extrair metadados relevantes do email processado.

#### Scenario: Extrair headers básicos
- **WHEN** o sistema processa um email válido
- **THEN** o sistema DEVE extrair os headers: From, To, Subject, Date
- **AND** o sistema DEVE formatar os headers de forma consistente

#### Scenario: Contar attachments
- **WHEN** o sistema processa um email com múltiplos attachments
- **THEN** o sistema DEVE contar o número total de attachments
- **AND** o sistema DEVE identificar quais são PDFs