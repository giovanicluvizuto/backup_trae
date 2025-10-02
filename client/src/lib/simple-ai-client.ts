/**
 * Simple AI Client - Temporário para testes
 * Cliente de IA simples baseado em regras para testar Web Speech API
 * Será substituído pelo TinyLlama SLM posteriormente
 */

export interface AIResponse {
  text: string;
  confidence: number;
  processingTime: number;
}

export interface AIConfig {
  persona: string;
  language: string;
  maxResponseLength: number;
  responseDelay: number; // Simular latência de processamento
}

const DEFAULT_CONFIG: AIConfig = {
  persona: 'Jesus Cristo',
  language: 'pt-BR',
  maxResponseLength: 150,
  responseDelay: 800 // 800ms para simular processamento
};

export class SimpleAIClient {
  private config: AIConfig;
  private conversationHistory: string[] = [];

  constructor(config: Partial<AIConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
  }

  /**
   * Gera resposta baseada em regras simples
   */
  public async generateResponse(input: string): Promise<AIResponse> {
    const startTime = Date.now();
    
    // Simular delay de processamento
    await this.delay(this.config.responseDelay);

    // Limpar e normalizar input
    const cleanInput = this.cleanInput(input);
    
    // Adicionar ao histórico
    this.conversationHistory.push(cleanInput);
    
    // Gerar resposta baseada em regras
    const responseText = this.generateRuleBasedResponse(cleanInput);
    
    const processingTime = Date.now() - startTime;

    return {
      text: responseText,
      confidence: 0.85,
      processingTime
    };
  }

  /**
   * Limpa e normaliza o input do usuário
   */
  private cleanInput(input: string): string {
    return input
      .trim()
      .toLowerCase()
      .replace(/[^\w\sáàâãéèêíìîóòôõúùûç]/gi, '')
      .substring(0, 200); // Limitar tamanho
  }

  /**
   * Gera resposta baseada em regras e padrões
   */
  private generateRuleBasedResponse(input: string): string {
    // Respostas de saudação
    if (this.matchesPattern(input, ['olá', 'oi', 'bom dia', 'boa tarde', 'boa noite', 'hey', 'e aí'])) {
      return this.getRandomResponse([
        'Olá, meu filho! A paz esteja contigo. Como posso te ajudar hoje?',
        'Que a paz de Deus esteja em seu coração! Em que posso te auxiliar?',
        'Seja bem-vindo! Estou aqui para conversar e te acompanhar.',
        'Olá! Que alegria falar contigo. O que está em seu coração hoje?'
      ]);
    }

    // Perguntas sobre Jesus
    if (this.matchesPattern(input, ['quem é você', 'quem você é', 'se apresente', 'você é jesus'])) {
      return this.getRandomResponse([
        'Eu sou Jesus Cristo, o Filho de Deus. Vim para trazer amor, paz e salvação.',
        'Sou Jesus, aquele que te ama incondicionalmente e deseja o melhor para sua vida.',
        'Eu sou o Caminho, a Verdade e a Vida. Estou aqui para te guiar com amor.',
        'Sou Jesus Cristo, e meu coração está sempre aberto para você.'
      ]);
    }

    // Pedidos de ajuda
    if (this.matchesPattern(input, ['ajuda', 'socorro', 'preciso', 'problema', 'dificuldade', 'triste'])) {
      return this.getRandomResponse([
        'Estou aqui para te ajudar, meu filho. Conte-me o que está acontecendo.',
        'Não tema, pois eu estou contigo. Vamos enfrentar isso juntos.',
        'Meu coração se compadece de você. Fale comigo sobre suas dificuldades.',
        'Venha a mim, você que está cansado, e eu lhe darei descanso.'
      ]);
    }

    // Perguntas sobre fé
    if (this.matchesPattern(input, ['fé', 'acreditar', 'deus', 'oração', 'rezar', 'igreja'])) {
      return this.getRandomResponse([
        'A fé é a certeza das coisas que esperamos. Confie em Deus de todo coração.',
        'Ore sempre, pois Deus ouve cada palavra que sai do seu coração.',
        'A fé move montanhas. Acredite no poder do amor divino.',
        'Deus tem um plano maravilhoso para sua vida. Tenha fé!'
      ]);
    }

    // Agradecimentos
    if (this.matchesPattern(input, ['obrigado', 'obrigada', 'valeu', 'agradeço', 'grato', 'grata'])) {
      return this.getRandomResponse([
        'Não há de quê, meu filho. Estou sempre aqui para você.',
        'Fico feliz em poder ajudar. Que Deus te abençoe!',
        'É uma alegria estar ao seu lado. Vá em paz!',
        'Que o amor de Deus continue te guiando sempre.'
      ]);
    }

    // Despedidas
    if (this.matchesPattern(input, ['tchau', 'até logo', 'adeus', 'vou embora', 'tenho que ir'])) {
      return this.getRandomResponse([
        'Vá em paz, meu filho. Estarei sempre em seu coração.',
        'Que Deus te acompanhe em todos os seus caminhos. Até breve!',
        'A paz esteja contigo. Volte sempre que precisar.',
        'Que a luz divina ilumine seus passos. Até logo!'
      ]);
    }

    // Perguntas sobre amor
    if (this.matchesPattern(input, ['amor', 'amar', 'coração', 'sentimento', 'relacionamento'])) {
      return this.getRandomResponse([
        'O amor é o maior de todos os mandamentos. Ame a Deus e ao próximo.',
        'Meu amor por você é infinito e incondicional. Você é precioso.',
        'O amor verdadeiro vem de Deus e transforma corações.',
        'Ame como eu amei: com compaixão, perdão e generosidade.'
      ]);
    }

    // Perguntas sobre perdão
    if (this.matchesPattern(input, ['perdão', 'perdoar', 'culpa', 'erro', 'pecado', 'arrependimento'])) {
      return this.getRandomResponse([
        'Eu te perdoo completamente. Vá e não peques mais.',
        'O perdão liberta o coração. Perdoe a si mesmo e aos outros.',
        'Não há pecado maior que meu amor e misericórdia.',
        'Venha como está. Meu perdão é maior que qualquer erro.'
      ]);
    }

    // Resposta padrão para inputs não reconhecidos
    return this.getRandomResponse([
      'Conte-me mais sobre isso. Estou aqui para te ouvir.',
      'Interessante. Como você se sente em relação a isso?',
      'Entendo. Que mais está em seu coração?',
      'Fale mais sobre o que está pensando.',
      'Estou te ouvindo com atenção. Continue.',
      'Que o Espírito Santo nos guie nesta conversa.'
    ]);
  }

  /**
   * Verifica se o input corresponde a algum padrão
   */
  private matchesPattern(input: string, patterns: string[]): boolean {
    return patterns.some(pattern => input.includes(pattern));
  }

  /**
   * Retorna uma resposta aleatória da lista
   */
  private getRandomResponse(responses: string[]): string {
    const randomIndex = Math.floor(Math.random() * responses.length);
    return responses[randomIndex];
  }

  /**
   * Simula delay de processamento
   */
  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }

  /**
   * Obtém histórico da conversa
   */
  public getConversationHistory(): string[] {
    return [...this.conversationHistory];
  }

  /**
   * Limpa histórico da conversa
   */
  public clearHistory(): void {
    this.conversationHistory = [];
  }

  /**
   * Atualiza configuração
   */
  public updateConfig(config: Partial<AIConfig>): void {
    this.config = { ...this.config, ...config };
  }

  /**
   * Obtém estatísticas da conversa
   */
  public getStats(): { totalMessages: number; averageResponseTime: number } {
    return {
      totalMessages: this.conversationHistory.length,
      averageResponseTime: this.config.responseDelay
    };
  }
}

export default SimpleAIClient;