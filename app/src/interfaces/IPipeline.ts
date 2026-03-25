/**
 * Interface para pipelines de processamento
 * TODO: Evoluir para suportar etapas encadeadas, retry, fallback
 */
export interface IPipeline<TInput, TOutput> {
  /**
   * Executa o pipeline com o input fornecido
   * @param input Dados de entrada
   * @returns Resultado do processamento
   */
  execute(input: TInput): Promise<TOutput>;

  /**
   * Adiciona uma etapa ao pipeline
   * @param step Função de transformação
   * @returns Pipeline atualizado
   */
  addStep<TStepOutput>(step: (input: TInput) => Promise<TStepOutput>): IPipeline<TInput, TStepOutput>;

  /**
   * Valida o input antes do processamento
   * @param input Dados de entrada
   * @throws Error se a validação falhar
   */
  validate?(input: TInput): void;
}