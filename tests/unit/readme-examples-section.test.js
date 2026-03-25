/**
 * Testes unitários para validar a seção "Exemplos" do README.md
 * Task 9.3: Adicionar seção "Exemplos" com output esperado
 */

const fs = require('fs');
const path = require('path');

describe('README.md - Seção Exemplos', () => {
  let readmeContent;

  beforeAll(() => {
    const readmePath = path.join(__dirname, '..', '..', 'README.md');
    readmeContent = fs.readFileSync(readmePath, 'utf8');
  });

  describe('Estrutura da seção Exemplos', () => {
    test('Deve conter seção "Exemplos" com emoji', () => {
      expect(readmeContent).toContain('## 📚 Exemplos');
    });

    test('Não deve mais conter nota placeholder da Task 9.3', () => {
      expect(readmeContent).not.toContain('Exemplos detalhados de uso serão adicionados na Task 9.3');
    });

    test('Deve mencionar arquivos MIME de exemplo', () => {
      expect(readmeContent).toMatch(/examples\/.*\.mime/);
    });
  });

  describe('Exemplo 1: Email Simples', () => {
    test('Deve ter seção "Email Simples (Texto Plano)"', () => {
      expect(readmeContent).toContain('Email Simples (Texto Plano)');
    });

    test('Deve referenciar arquivo simple-email.mime', () => {
      expect(readmeContent).toContain('simple-email.mime');
    });

    test('Deve mostrar output esperado com success: true', () => {
      const exampleMatch = readmeContent.match(/### Exemplo 1.*?---/s);
      expect(exampleMatch).toBeTruthy();
      expect(exampleMatch[0]).toContain('"success": true');
      expect(exampleMatch[0]).toContain('"attachments": []');
    });

    test('Deve incluir validações realizadas', () => {
      const exampleMatch = readmeContent.match(/### Exemplo 1.*?---/s);
      expect(exampleMatch[0]).toContain('Validações realizadas:');
      expect(exampleMatch[0]).toContain('Headers extraídos corretamente');
    });
  });

  describe('Exemplo 2: Email com PDF Anexado', () => {
    test('Deve ter seção "Email com PDF Anexado"', () => {
      expect(readmeContent).toContain('Email com PDF Anexado');
    });

    test('Deve referenciar arquivo email-with-pdf.mime', () => {
      expect(readmeContent).toContain('email-with-pdf.mime');
    });

    test('Deve mostrar comando npm run invoke:example', () => {
      const exampleMatch = readmeContent.match(/### Exemplo 2.*?---/s);
      expect(exampleMatch).toBeTruthy();
      expect(exampleMatch[0]).toContain('npm run invoke:example');
    });

    test('Deve mostrar output com attachment PDF válido', () => {
      const exampleMatch = readmeContent.match(/### Exemplo 2.*?### Exemplo 3/s);
      expect(exampleMatch).toBeTruthy();
      expect(exampleMatch[0]).toContain('"isPdf": true');
      expect(exampleMatch[0]).toContain('"isValid": true');
      expect(exampleMatch[0]).toContain('"contentType": "application/pdf"');
    });

    test('Deve incluir validação de assinatura PDF', () => {
      const exampleMatch = readmeContent.match(/### Exemplo 2.*?### Exemplo 3/s);
      expect(exampleMatch[0]).toContain('Assinatura PDF validada (%PDF-)');
    });

    test('Deve mostrar estrutura multipart', () => {
      const exampleMatch = readmeContent.match(/### Exemplo 2.*?---/s);
      expect(exampleMatch[0]).toContain('multipart/mixed');
      expect(exampleMatch[0]).toContain('boundary');
    });
  });

  describe('Exemplo 3: Email com Múltiplos Attachments', () => {
    test('Deve ter seção "Email com Múltiplos Attachments"', () => {
      expect(readmeContent).toContain('Email com Múltiplos Attachments');
    });

    test('Deve mostrar múltiplos attachments no output', () => {
      const exampleMatch = readmeContent.match(/### Exemplo 3.*?---/s);
      expect(exampleMatch).toBeTruthy();
      expect(exampleMatch[0]).toContain('"totalAttachments": 3');
      expect(exampleMatch[0]).toContain('"pdfAttachments": 2');
    });

    test('Deve incluir attachment não-PDF (notes.txt)', () => {
      const exampleMatch = readmeContent.match(/### Exemplo 3.*?---/s);
      expect(exampleMatch[0]).toContain('notes.txt');
      expect(exampleMatch[0]).toContain('"isPdf": false');
    });
  });

  describe('Exemplo 4: Email Malformado', () => {
    test('Deve ter seção "Email Malformado (Tratamento de Erro)"', () => {
      expect(readmeContent).toContain('Email Malformado (Tratamento de Erro)');
    });

    test('Deve referenciar arquivo malformed-email.mime', () => {
      expect(readmeContent).toContain('malformed-email.mime');
    });

    test('Deve mostrar output com success: false', () => {
      const exampleMatch = readmeContent.match(/### Exemplo 4.*?---/s);
      expect(exampleMatch).toBeTruthy();
      expect(exampleMatch[0]).toContain('"success": false');
    });

    test('Deve mostrar mensagem de erro padrão', () => {
      const exampleMatch = readmeContent.match(/### Exemplo 4.*?---/s);
      expect(exampleMatch[0]).toContain('Erro XPTO ocorrido, DEVEMOS lidar com exceção');
    });

    test('Deve incluir detalhes do erro', () => {
      const exampleMatch = readmeContent.match(/### Exemplo 4.*?---/s);
      expect(exampleMatch[0]).toContain('"type":');
      expect(exampleMatch[0]).toContain('"details":');
    });
  });

  describe('Exemplo 5: Arquivo Excede Limite de Tamanho', () => {
    test('Deve ter seção "Arquivo Excede Limite de Tamanho"', () => {
      expect(readmeContent).toContain('Arquivo Excede Limite de Tamanho');
    });

    test('Deve mencionar limite de 10MB', () => {
      const exampleMatch = readmeContent.match(/### Exemplo 5.*?---/s);
      expect(exampleMatch).toBeTruthy();
      expect(exampleMatch[0]).toContain('10MB');
    });

    test('Deve mostrar erro de tamanho excedido', () => {
      const exampleMatch = readmeContent.match(/### Exemplo 5.*?---/s);
      expect(exampleMatch[0]).toContain('FileSizeExceededError');
      expect(exampleMatch[0]).toContain('"maxSizeMB": 10.0');
    });
  });

  describe('Exemplo 6: PDF com Assinatura Inválida', () => {
    test('Deve ter seção "PDF com Assinatura Inválida"', () => {
      expect(readmeContent).toContain('PDF com Assinatura Inválida');
    });

    test('Deve mostrar attachment com isPdf: false', () => {
      const exampleMatch = readmeContent.match(/### Exemplo 6.*?---/s);
      expect(exampleMatch).toBeTruthy();
      expect(exampleMatch[0]).toContain('"isPdf": false');
      expect(exampleMatch[0]).toContain('"isValid": false');
    });

    test('Deve explicar erro de assinatura PDF', () => {
      const exampleMatch = readmeContent.match(/### Exemplo 6.*?---/s);
      expect(exampleMatch[0]).toContain('Assinatura PDF não encontrada');
      expect(exampleMatch[0]).toContain('%PDF-');
    });
  });

  describe('Seções auxiliares', () => {
    test('Deve ter tabela resumo dos cenários', () => {
      expect(readmeContent).toContain('Resumo dos Cenários de Teste');
      expect(readmeContent).toContain('| Cenário | Arquivo | Resultado Esperado |');
    });

    test('Deve ter seção "Criando Seus Próprios Exemplos"', () => {
      expect(readmeContent).toContain('Criando Seus Próprios Exemplos');
    });

    test('Deve ter seção "Interpretando os Resultados"', () => {
      expect(readmeContent).toContain('Interpretando os Resultados');
    });

    test('Deve explicar campos importantes do output', () => {
      const interpretingSection = readmeContent.match(/Interpretando os Resultados.*$/s);
      expect(interpretingSection).toBeTruthy();
      expect(interpretingSection[0]).toContain('`success`');
      expect(interpretingSection[0]).toContain('`email.attachments[].isPdf`');
      expect(interpretingSection[0]).toContain('`email.attachments[].isValid`');
      expect(interpretingSection[0]).toContain('`metadata.pdfAttachments`');
    });
  });

  describe('Requisitos de especificação', () => {
    test('Deve incluir todos os 6 exemplos principais', () => {
      const exampleMatches = readmeContent.match(/### Exemplo \d:/g);
      expect(exampleMatches).toBeTruthy();
      expect(exampleMatches.length).toBeGreaterThanOrEqual(6);
    });

    test('Deve incluir comandos executáveis para cada exemplo', () => {
      const commandMatches = readmeContent.match(/npm run invoke/g);
      expect(commandMatches).toBeTruthy();
      expect(commandMatches.length).toBeGreaterThanOrEqual(6);
    });

    test('Deve incluir outputs JSON formatados', () => {
      const jsonMatches = readmeContent.match(/"success":/g);
      expect(jsonMatches).toBeTruthy();
      expect(jsonMatches.length).toBeGreaterThanOrEqual(6);
    });

    test('Deve incluir validações para cada exemplo', () => {
      const validationMatches = readmeContent.match(/Validações realizadas:/g);
      expect(validationMatches).toBeTruthy();
      expect(validationMatches.length).toBeGreaterThanOrEqual(6);
    });
  });

  describe('Cenários de processamento de email conforme spec', () => {
    test('Deve cobrir cenário: Processar email simples com texto', () => {
      expect(readmeContent).toContain('Email Simples (Texto Plano)');
      expect(readmeContent).toContain('"body":');
    });

    test('Deve cobrir cenário: Processar email com attachment PDF', () => {
      expect(readmeContent).toContain('Email com PDF Anexado');
      expect(readmeContent).toContain('application/pdf');
    });

    test('Deve cobrir cenário: Lidar com email malformado', () => {
      expect(readmeContent).toContain('Email Malformado');
      expect(readmeContent).toContain('Erro XPTO ocorrido');
    });

    test('Deve cobrir cenário: Validar tamanho máximo do email', () => {
      expect(readmeContent).toContain('Limite de Tamanho');
      expect(readmeContent).toContain('10MB');
    });

    test('Deve cobrir cenário: Extrair headers básicos', () => {
      expect(readmeContent).toContain('"from":');
      expect(readmeContent).toContain('"to":');
      expect(readmeContent).toContain('"subject":');
      expect(readmeContent).toContain('"date":');
    });

    test('Deve cobrir cenário: Contar attachments', () => {
      expect(readmeContent).toContain('"totalAttachments":');
      expect(readmeContent).toContain('"pdfAttachments":');
    });
  });
});
