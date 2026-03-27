## 1. Configuração e validações iniciais

- [ ] 1.1 Adicionar novas variáveis `.env` (`ATTACHMENT_SAVE_DIR`, `ATTACHMENT_BUCKET`, `ATTACHMENT_PREFIX`, `MAX_ATTACHMENT_SIZE_MB`) e atualizar `.env.example` com descrições e defaults.
- [ ] 1.2 Implementar validação de variáveis obrigatórias no início do handler (Lambda/CLI), lançando `NotDownloadPathException` quando faltar config do storage selecionado.

## 2. Estratégia de storage (Strategy)

- [ ] 2.1 Definir interface de strategy de storage para salvar attachments (save com overwrite, entrada base64 + filename).
- [ ] 2.2 Implementar LocalStorageStrategy usando `ATTACHMENT_SAVE_DIR`, com sanitização de filename e overwrite permitido.
- [ ] 2.3 Implementar S3StorageStrategy usando `ATTACHMENT_BUCKET` e `ATTACHMENT_PREFIX`, confiando em versionamento para overwrite.
- [ ] 2.4 Implementar seleção de strategy por config (env/flag) e injetar no pipeline de salvamento.

## 3. Pipeline de salvamento

- [ ] 3.1 Criar etapa/pipeline Attachment Save após PDF Validate, recebendo attachments válidos e chamando a strategy configurada.
- [ ] 3.2 Garantir que apenas PDFs válidos (dentro do limite) sejam enviados para salvamento; inválidos devem lançar e interromper.
- [ ] 3.3 Propagar exceções de falha de salvamento para interromper a pipeline.

## 4. Limites e validação de tamanho

- [ ] 4.1 Tornar o limite de tamanho de attachment configurável via `MAX_ATTACHMENT_SIZE_MB` (default 10MB) e aplicar na validação de PDF/attachments.
- [ ] 4.2 Reutilizar o limite em todas as etapas relevantes (parse/validação e salvamento).

## 5. Testes

- [ ] 5.1 Adicionar testes unitários das strategies (Local e S3) cobrindo sucesso, filename sanitization e falhas.
- [ ] 5.2 Adicionar testes do pipeline garantindo interrupção em falha de salvamento e sucesso com overwrite.
- [ ] 5.3 Atualizar/incluir testes de integração (Lambda/CLI) para casos: env ausente (NotDownloadPathException), PDF válido salvo, PDF inválido interrompe.
