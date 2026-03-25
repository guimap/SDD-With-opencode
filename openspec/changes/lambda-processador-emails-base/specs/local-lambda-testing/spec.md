## ADDED Requirements

### Requirement: Testar lambda localmente via CLI
O sistema DEVE permitir testar a lambda localmente via interface de linha de comando.

#### Scenario: Invocar lambda com arquivo MIME
- **WHEN** o usuário executa `npm run invoke -- caminho/para/email.mime`
- **THEN** o sistema DEVE ler o arquivo do caminho especificado
- **AND** o sistema DEVE processar o email
- **AND** o sistema DEVE retornar resultado em formato JSON no console

#### Scenario: Usar exemplo pré-definido
- **WHEN** o usuário executa `npm run invoke:example`
- **THEN** o sistema DEVE processar o arquivo de exemplo `examples/email1.mime`
- **AND** o sistema DEVE mostrar output formatado

#### Scenario: Arquivo não encontrado
- **WHEN** o usuário especifica um caminho de arquivo inexistente
- **THEN** o sistema DEVE retornar erro claro indicando "Arquivo não encontrado"
- **AND** o sistema DEVE encerrar com código de erro 1

### Requirement: Scripts de invocação no package.json
O sistema DEVE incluir scripts configurados no package.json para facilitar testes.

#### Scenario: Executar script invoke
- **WHEN** o usuário executa `npm run invoke`
- **THEN** o sistema DEVE mostrar uso correto: "node scripts/invoke.js <path-to-mime-file>"
- **AND** o sistema DEVE encerrar com código de erro 1 (falta de argumento)

#### Scenario: Executar script de exemplo
- **WHEN** o usuário executa `npm run invoke:example`
- **THEN** o sistema DEVE processar automaticamente um exemplo pré-definido
- **AND** o sistema DEVE mostrar output no console

### Requirement: Output formatado para debugging
O sistema DEVE fornecer output formatado para facilitar debugging.

#### Scenario: Output JSON formatado
- **WHEN** o sistema processa um email com sucesso
- **THEN** o sistema DEVE retornar JSON com indentação de 2 espaços
- **AND** o JSON DEVE incluir campos: success, email, processingTime

#### Scenario: Output de erro estruturado
- **WHEN** ocorre um erro no processamento
- **THEN** o sistema DEVE retornar JSON com campos: success, error, details
- **AND** o campo error DEVE conter "Erro XPTO ocorrido, DEVEMOS lidar com exceção"

### Requirement: Exemplos de teste
O sistema DEVE incluir exemplos de arquivos MIME para testes.

#### Scenario: Exemplo de email simples
- **WHEN** o sistema é instalado
- **THEN** DEVE existir arquivo `examples/simple-email.mime` com email básico
- **AND** o arquivo DEVE conter headers e corpo de texto

#### Scenario: Exemplo de email com PDF
- **WHEN** o sistema é instalado
- **THEN** DEVE existir arquivo `examples/email-with-pdf.mime` com attachment PDF
- **AND** o PDF DEVE ser válido (assinatura %PDF-)