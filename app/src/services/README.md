# EmailParserService

Serviço completo para parsing de emails MIME que integra todos os utilitários das tasks 3.1-3.4.

## Funcionalidades

1. **Parse de headers MIME** - usando `MimeHeaderParser` (task 3.1)
2. **Extração de corpo de texto** - usando `MimeBodyExtractor` (task 3.2)
3. **Detecção de attachments multipart** - usando `MultipartDetector` (task 3.3)
4. **Extração de metadados de attachments** - usando `AttachmentMetadataExtractor` (task 3.4)
5. **Retorno de objeto Email** - conforme model definido na task 2.4

## Validações Implementadas

- **Limite de tamanho**: 10MB (conforme spec)
- **Validação de encoding**: UTF-8 (tenta ler como UTF-8, retorna erro se falhar)
- **Tratamento de exceções**: Mensagem padrão "Erro XPTO ocorrido, DEVEMOS lidar com exceção"

## Uso Básico

```typescript
import { EmailParserService } from './EmailParserService';

// Parse simples
const email = EmailParserService.parse(mimeContent);

// Parse com validações (tamanho e encoding)
const email = EmailParserService.parseWithValidation(mimeContent);

// Validações individuais
EmailParserService.validateSize(mimeContent, 10); // 10MB limite
EmailParserService.validateEncoding(mimeContent);

// Extração de headers formatados
const headers = EmailParserService.extractFormattedHeaders(mimeContent);
```

## Estrutura do Retorno

O serviço retorna um objeto `Email` com a seguinte estrutura:

```typescript
{
  headers: {
    from: string;
    to: string;
    subject: string;
    date?: string;
    [key: string]: string | undefined;
  },
  body: string; // Corpo do email em texto plano
  attachments: Attachment[]; // Array de attachments
  metadata: {
    size: number; // Tamanho total em bytes
    attachmentCount: number; // Número total de attachments
    pdfCount: number; // Número de attachments PDF
    processedAt: Date; // Timestamp do processamento
    processingTimeMs: number; // Duração do processamento
    totalAttachments: number; // Estatísticas extras
    // ... outras estatísticas
  }
}
```

## Integração com Utilitários

O `EmailParserService` é uma fachada que orquestra os seguintes utilitários:

1. **MimeHeaderParser**: Extrai e parseia headers MIME
2. **MimeBodyExtractor**: Extrai corpo de texto de emails simples e multipart
3. **MultipartDetector**: Detecta e divide partes multipart, identifica attachments
4. **AttachmentMetadataExtractor**: Extrai metadados detalhados de attachments

## Cenários Suportados

### Cenário 1: Email simples com texto
- **WHEN**: Sistema recebe arquivo MIME com corpo de texto
- **THEN**: Extrai headers (From, To, Subject) e corpo em texto plano

### Cenário 2: Email com attachment PDF
- **WHEN**: Sistema recebe arquivo MIME com attachment PDF
- **THEN**: Identifica attachment como PDF, extrai metadados (filename, size), valida assinatura básica (%PDF-)

### Cenário 3: Email malformado
- **WHEN**: Sistema recebe arquivo MIME malformado
- **THEN**: Lança exceção com mensagem "Erro XPTO ocorrido, DEVEMOS lidar com exceção" e inclui detalhes do erro

### Cenário 4: Validação de tamanho
- **WHEN**: Sistema recebe arquivo MIME maior que 10MB
- **THEN**: Rejeita processamento e retorna erro indicando limite excedido

### Cenário 5: Validação de encoding
- **WHEN**: Sistema recebe arquivo MIME com encoding diferente de UTF-8
- **THEN**: Tenta ler como UTF-8, se falhar retorna erro de encoding

## Testes Unitários

Os testes unitários cobrem:
- Parse de email simples
- Parse de email com attachment PDF
- Tratamento de email malformado
- Validações de tamanho e encoding
- Integração com modelos Email e Attachment
- Extração de headers formatados

## Próximos Passos

Esta task desbloqueia:
- **Task 5.3**: Implementar EmailProcessorService que orquestra o processamento
- **Task 6.1**: Implementar script invoke.js para leitura de arquivos
- **Task 9.1**: Criar README.md com estrutura do projeto