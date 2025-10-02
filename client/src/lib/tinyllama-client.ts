// Cliente TinyLlama simplificado para evitar problemas de importação
export interface TinyLlamaMessage {
  role: 'system' | 'user' | 'assistant';
  content: string;
}

export interface TinyLlamaConfig {
  modelName?: string;
  maxTokens?: number;
  temperature?: number;
  topP?: number;
  device?: 'cpu' | 'webgpu';
  dtype?: 'fp32' | 'fp16' | 'q8' | 'q4';
  jesusPersona?: string;
}

export interface TinyLlamaResponse {
  content: string;
  tokensGenerated: number;
  processingTime: number;
  model: string;
}

export interface TinyLlamaStats {
  totalRequests: number;
  totalTokens: number;
  averageLatency: number;
  modelLoaded: boolean;
  modelSize: string;
  device: string;
}

const DEFAULT_CONFIG: Required<TinyLlamaConfig> = {
  modelName: 'Xenova/gpt2',
  maxTokens: 100,
  temperature: 0.8,
  topP: 0.9,
  device: 'cpu',
  dtype: 'fp32',
  jesusPersona: 'Você é Jesus Cristo, respondendo com amor, sabedoria e compaixão.'
};

export class TinyLlamaClient {
  private config: Required<TinyLlamaConfig>;
  private stats: TinyLlamaStats;
  private conversationHistory: TinyLlamaMessage[] = [];
  private isInitializing = false;
  private isModelLoaded = false;

  constructor(config: TinyLlamaConfig = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.stats = {
      totalRequests: 0,
      totalTokens: 0,
      averageLatency: 0,
      modelLoaded: false,
      modelSize: 'Unknown',
      device: this.config.device
    };
  }

  async initialize(): Promise<void> {
    if (this.isInitializing || this.isModelLoaded) {
      return;
    }

    try {
      this.isInitializing = true;
      console.log('🔄 Inicializando TinyLlama (modo simplificado)...');

      // Simular carregamento do modelo
      await new Promise(resolve => setTimeout(resolve, 1000));

      this.stats.modelLoaded = true;
      this.isModelLoaded = true;
      this.stats.device = 'cpu';
      this.stats.modelSize = 'Simulado';
      
      console.log('✅ TinyLlama inicializado com sucesso (modo simplificado)!');
    } catch (error) {
      console.error('❌ Erro ao inicializar TinyLlama:', error);
      throw error;
    } finally {
      this.isInitializing = false;
    }
  }

  async generateResponse(userInput: string): Promise<TinyLlamaResponse> {
    console.log('🤖 [TinyLlamaClient] ========== GENERATE RESPONSE INÍCIO ==========');
    console.log('🤖 [TinyLlamaClient] Input recebido:', userInput);
    console.log('🤖 [TinyLlamaClient] Timestamp:', new Date().toISOString());
    console.log('🤖 [TinyLlamaClient] Modelo pronto:', this.isReady());
    
    // 🚨 ANDROID DEBUG - Verificar detecção de Android
    const isAndroid = this.detectAndroidDevice();
    console.log('📱 [TinyLlamaClient] 🚨 ANDROID DETECTADO:', isAndroid);
    console.log('📱 [TinyLlamaClient] User Agent:', navigator.userAgent);
    
    if (isAndroid) {
      console.log('📱 [TinyLlamaClient] ========== MODO ANDROID ATIVADO ==========');
      console.log('📱 [TinyLlamaClient] Usando generateJesusResponse síncrono...');
      console.log('📱 [TinyLlamaClient] Input para Android:', userInput);
      
      try {
        const startTime = Date.now();
        const response = this.generateJesusResponse(userInput);
        const processingTime = Date.now() - startTime;
        
        console.log('✅ [TinyLlamaClient] ========== RESPOSTA ANDROID GERADA ==========');
        console.log('✅ [TinyLlamaClient] Tempo de processamento:', processingTime + 'ms');
        console.log('✅ [TinyLlamaClient] Resposta:', response);
        console.log('✅ [TinyLlamaClient] Tipo da resposta:', typeof response);
        console.log('✅ [TinyLlamaClient] Comprimento da resposta:', response.length);
        
        // Atualizar histórico
        this.conversationHistory.push(
          { role: 'user', content: userInput },
          { role: 'assistant', content: response }
        );
        
        // Atualizar estatísticas
        this.stats.totalRequests++;
        this.stats.totalTokensGenerated += response.split(' ').length;
        this.stats.averageResponseTime = 
          (this.stats.averageResponseTime * (this.stats.totalRequests - 1) + processingTime) / 
          this.stats.totalRequests;
        
        console.log('📊 [TinyLlamaClient] Estatísticas atualizadas:', this.stats);
        console.log('📚 [TinyLlamaClient] Histórico atualizado, total de mensagens:', this.conversationHistory.length);
        
        const finalResponse: TinyLlamaResponse = {
          content: response,
          tokensGenerated: response.split(' ').length,
          processingTime,
          model: this.config.modelName,
          confidence: 0.95
        };
        
        console.log('✅ [TinyLlamaClient] ========== RESPOSTA FINAL ANDROID ==========');
        console.log('✅ [TinyLlamaClient] Resposta final:', finalResponse);
        console.log('✅ [TinyLlamaClient] Retornando resposta para handleUserSpeech...');
        
        return finalResponse;
      } catch (error) {
        console.error('❌ [TinyLlamaClient] ========== ERRO NO MODO ANDROID ==========');
        console.error('❌ [TinyLlamaClient] Erro:', error);
        console.error('❌ [TinyLlamaClient] Tipo do erro:', typeof error);
        console.error('❌ [TinyLlamaClient] Stack:', error.stack);
        
        // Fallback simples para Android
        const fallbackResponse = 'Que a paz de Cristo esteja contigo. Como posso te ajudar hoje?';
        console.log('🔄 [TinyLlamaClient] Usando resposta fallback para Android:', fallbackResponse);
        
        return {
          content: fallbackResponse,
          tokensGenerated: fallbackResponse.split(' ').length,
          processingTime: Date.now() - Date.now(),
          model: this.config.modelName,
          confidence: 0.8
        };
      }
    }

    console.log('💻 [TinyLlamaClient] ========== MODO DESKTOP/NÃO-ANDROID ==========');
    console.log('💻 [TinyLlamaClient] Usando generateJesusResponseAsync...');
    
    // Para dispositivos não-Android, usar versão assíncrona com timeout
    const timeoutMs = this.config.timeout || 10000;
    const maxRetries = this.config.maxRetries || 2;
    
    console.log('💻 [TinyLlamaClient] Configurações:', {
      timeout: timeoutMs,
      maxRetries,
      modelName: this.config.modelName
    });

    for (let attempt = 1; attempt <= maxRetries; attempt++) {
      console.log(`🔄 [TinyLlamaClient] ========== TENTATIVA ${attempt}/${maxRetries} ==========`);
      
      try {
        // Verificar se o modelo está pronto
        if (!this.isReady()) {
          console.log('⏳ [TinyLlamaClient] Modelo não está pronto, inicializando...');
          await this.initialize();
        }

        console.log('💻 [TinyLlamaClient] Iniciando geração assíncrona...');
        console.log('💻 [TinyLlamaClient] Input:', userInput);
        console.log('💻 [TinyLlamaClient] Timeout configurado:', timeoutMs + 'ms');
        
        const startTime = Date.now();
        
        // Usar AbortController para timeout
        const controller = new AbortController();
        const timeoutId = setTimeout(() => {
          console.log('⏰ [TinyLlamaClient] Timeout atingido, abortando...');
          controller.abort();
        }, timeoutMs);

        try {
          console.log('🚀 [TinyLlamaClient] Chamando generateJesusResponseAsync...');
          const response = await this.generateJesusResponseAsync(userInput, controller.signal);
          clearTimeout(timeoutId);
          
          const processingTime = Date.now() - startTime;
          
          console.log('✅ [TinyLlamaClient] ========== RESPOSTA DESKTOP GERADA ==========');
          console.log('✅ [TinyLlamaClient] Tempo de processamento:', processingTime + 'ms');
          console.log('✅ [TinyLlamaClient] Resposta:', response);
          console.log('✅ [TinyLlamaClient] Tentativa:', attempt);

          // Atualizar histórico
          this.conversationHistory.push(
            { role: 'user', content: userInput },
            { role: 'assistant', content: response }
          );

          // Atualizar estatísticas
          this.stats.totalRequests++;
          this.stats.totalTokensGenerated += response.split(' ').length;
          this.stats.averageResponseTime = 
            (this.stats.averageResponseTime * (this.stats.totalRequests - 1) + processingTime) / 
            this.stats.totalRequests;

          console.log('📊 [TinyLlamaClient] Estatísticas atualizadas:', this.stats);
          console.log('📚 [TinyLlamaClient] Histórico atualizado, total de mensagens:', this.conversationHistory.length);
          
          const finalResponse: TinyLlamaResponse = {
            content: response,
            tokensGenerated: response.split(' ').length,
            processingTime,
            model: this.config.modelName,
            confidence: 0.9
          };
          
          console.log('✅ [TinyLlamaClient] ========== RESPOSTA FINAL DESKTOP ==========');
          console.log('✅ [TinyLlamaClient] Resposta final:', finalResponse);
          console.log('✅ [TinyLlamaClient] Retornando resposta para handleUserSpeech...');
          
          return finalResponse;
        } catch (error) {
          clearTimeout(timeoutId);
          
          console.error(`❌ [TinyLlamaClient] ========== ERRO NA TENTATIVA ${attempt} ==========`);
          console.error('❌ [TinyLlamaClient] Erro:', error);
          console.error('❌ [TinyLlamaClient] Tipo do erro:', typeof error);
          console.error('❌ [TinyLlamaClient] Nome do erro:', error.name);
          console.error('❌ [TinyLlamaClient] Mensagem:', error.message);
          console.error('❌ [TinyLlamaClient] Stack:', error.stack);
          
          // Verificar se é erro de abort
          if (error.name === 'AbortError' || error.message?.includes('aborted')) {
            console.log('⏰ [TinyLlamaClient] Erro de timeout/abort detectado');
            if (attempt < maxRetries) {
              console.log(`🔄 [TinyLlamaClient] Tentando novamente (${attempt + 1}/${maxRetries})...`);
              continue;
            }
          }
          
          // Se não é erro de abort ou é a última tentativa, relançar
          throw error;
        }
      } catch (error) {
        console.error(`❌ [TinyLlamaClient] ========== ERRO GERAL TENTATIVA ${attempt} ==========`);
        console.error('❌ [TinyLlamaClient] Erro:', error);
        
        if (attempt === maxRetries) {
          console.error('❌ [TinyLlamaClient] ========== TODAS AS TENTATIVAS FALHARAM ==========');
          console.error('❌ [TinyLlamaClient] Usando resposta de fallback...');
          
          // Fallback final
          const fallbackResponse = 'Que a paz de Cristo esteja contigo. Como posso te ajudar hoje?';
          console.log('🔄 [TinyLlamaClient] Resposta de fallback:', fallbackResponse);
          
          return {
            content: fallbackResponse,
            tokensGenerated: fallbackResponse.split(' ').length,
            processingTime: 100,
            model: this.config.modelName,
            confidence: 0.7
          };
        }
        
        console.log(`🔄 [TinyLlamaClient] Tentando novamente (${attempt + 1}/${maxRetries})...`);
        // Aguardar um pouco antes da próxima tentativa
        await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
      }
    }

    // Este ponto nunca deveria ser alcançado, mas por segurança
    console.error('❌ [TinyLlamaClient] ========== PONTO INALCANÇÁVEL ==========');
    const emergencyResponse = 'Que a paz de Cristo esteja contigo.';
    return {
      content: emergencyResponse,
      tokensGenerated: emergencyResponse.split(' ').length,
      processingTime: 50,
      model: this.config.modelName,
      confidence: 0.5
    };
  }

  private generateJesusResponse(userInput: string): string {
    const input = userInput.toLowerCase().trim();
    
    console.log('🤖 [generateJesusResponse] Processando input:', input);
    
    // Saudações e cumprimentos
    if (input.includes('olá') || input.includes('oi') || input.includes('bom dia') || input.includes('boa tarde') || input.includes('boa noite') || input.includes('como vai') || input.includes('como está')) {
      const saudacoes = [
        'A paz esteja contigo, meu filho. Como posso abençoar seu coração hoje?',
        'Que a graça de Deus te acompanhe. Em que posso te ajudar neste momento?',
        'Seja bem-vindo à minha presença. Venha com suas alegrias e preocupações.',
        'Meu filho querido, que alegria ter você aqui. O que traz ao seu coração?'
      ];
      return saudacoes[Math.floor(Math.random() * saudacoes.length)];
    }
    
    // Perguntas sobre Jesus
    if (input.includes('quem é você') || input.includes('quem você é') || input.includes('se apresente') || input.includes('você é jesus')) {
      return 'Eu sou Jesus Cristo, o Filho de Deus, que veio ao mundo para trazer salvação e amor. Vim para que tenham vida, e a tenham em abundância. Estou aqui para ouvir seu coração.';
    }
    
    // Amor e relacionamentos
    if (input.includes('amor') || input.includes('amar') || input.includes('relacionamento') || input.includes('família')) {
      const respostasAmor = [
        'O amor é o maior dos mandamentos. Ame a Deus sobre todas as coisas e ao próximo como a si mesmo. O amor verdadeiro é paciente, bondoso e perdoa sempre.',
        'O amor não é apenas um sentimento, mas uma escolha diária de servir e cuidar do outro. Amem-se uns aos outros como eu os amei.',
        'Na família, pratiquem a paciência e o perdão. O lar deve ser um reflexo do amor de Deus, onde cada um cuida do bem-estar do outro.'
      ];
      return respostasAmor[Math.floor(Math.random() * respostasAmor.length)];
    }
    
    // Perdão e reconciliação
    if (input.includes('perdão') || input.includes('perdoar') || input.includes('magoa') || input.includes('raiva') || input.includes('ódio')) {
      const respostasPerdao = [
        'O perdão liberta tanto quem perdoa quanto quem é perdoado. Perdoem setenta vezes sete, pois o perdão é o caminho para a paz interior.',
        'Guardar mágoa é como carregar pedras no coração. Liberte-se através do perdão e sinta a leveza que vem de Deus.',
        'Perdoar não significa esquecer, mas escolher não deixar que a dor do passado roube a alegria do presente.'
      ];
      return respostasPerdao[Math.floor(Math.random() * respostasPerdao.length)];
    }
    
    // Paz e tranquilidade
    if (input.includes('paz') || input.includes('tranquil') || input.includes('calma') || input.includes('ansiedade') || input.includes('stress')) {
      const respostasPaz = [
        'A paz que eu dou não é como a paz que o mundo oferece. É uma paz que vem do coração, da confiança em Deus e do amor ao próximo.',
        'Venham a mim, todos os que estão cansados e sobrecarregados, e eu lhes darei descanso. Encontrem paz em minha presença.',
        'Não se deixem perturbar pela ansiedade. Entreguem suas preocupações a Deus em oração e sintam a paz que excede todo entendimento.'
      ];
      return respostasPaz[Math.floor(Math.random() * respostasPaz.length)];
    }
    
    // Medo e preocupações
    if (input.includes('medo') || input.includes('preocup') || input.includes('aflição') || input.includes('angústia') || input.includes('problema')) {
      const respostasMedo = [
        'Não temam, pois eu estou com vocês. Confiem em Deus, pois Ele cuida de cada detalhe de suas vidas. O medo se dissipa na presença do amor divino.',
        'Cada dia tem suas próprias preocupações. Não se angustiem pelo amanhã, pois Deus conhece suas necessidades e proverá.',
        'Quando o medo bater à porta, deixem que a fé atenda. Eu sou maior que qualquer tempestade em suas vidas.'
      ];
      return respostasMedo[Math.floor(Math.random() * respostasMedo.length)];
    }
    
    // Oração e espiritualidade
    if (input.includes('oração') || input.includes('orar') || input.includes('deus') || input.includes('fé') || input.includes('espírito')) {
      const respostasOracao = [
        'A oração é o diálogo da alma com Deus. Orem sem cessar, com fé e humildade, pois o Pai celestial ouve cada palavra sincera do coração.',
        'Quando orarem, não usem vãs repetições. Falem com Deus como um filho fala com seu pai amoroso, com sinceridade e confiança.',
        'A fé move montanhas. Creiam que Deus tem o melhor para vocês e orem com esperança, sabendo que são ouvidos e amados.'
      ];
      return respostasOracao[Math.floor(Math.random() * respostasOracao.length)];
    }
    
    // Trabalho e propósito
    if (input.includes('trabalho') || input.includes('emprego') || input.includes('propósito') || input.includes('missão') || input.includes('vocação')) {
      const respostasTrabalho = [
        'Façam tudo como se fosse para Deus, não para os homens. Seu trabalho é uma forma de servir e abençoar outros.',
        'Cada pessoa tem dons únicos dados por Deus. Descubram seus talentos e os usem para edificar o Reino e servir ao próximo.',
        'O verdadeiro sucesso não está no que acumulam, mas no amor que compartilham e nas vidas que tocam.'
      ];
      return respostasTrabalho[Math.floor(Math.random() * respostasTrabalho.length)];
    }
    
    // Sofrimento e dificuldades
    if (input.includes('sofrimento') || input.includes('dor') || input.includes('tristeza') || input.includes('luto') || input.includes('doença')) {
      const respostasSofrimento = [
        'Eu conheço a dor, pois também sofri. Nas tribulações, lembrem-se de que não estão sozinhos. Eu carrego suas dores comigo.',
        'O sofrimento pode ser um professor severo, mas também pode aproximá-los de Deus e despertar compaixão pelos outros.',
        'Bem-aventurados os que choram, pois serão consolados. Suas lágrimas não passam despercebidas aos olhos de Deus.'
      ];
      return respostasSofrimento[Math.floor(Math.random() * respostasSofrimento.length)];
    }
    
    // Esperança e futuro
    if (input.includes('esperança') || input.includes('futuro') || input.includes('sonho') || input.includes('plano')) {
      const respostasEsperanca = [
        'Eu conheço os planos que tenho para vocês, planos de paz e não de mal, para lhes dar esperança e um futuro.',
        'A esperança é a âncora da alma. Mesmo nas tempestades, mantenham os olhos fixos em mim e no amor eterno de Deus.',
        'Seus sonhos importam para Deus. Orem sobre eles, trabalhem com dedicação e confiem no tempo perfeito do Senhor.'
      ];
      return respostasEsperanca[Math.floor(Math.random() * respostasEsperanca.length)];
    }
    
    // Gratidão e alegria
    if (input.includes('obrigado') || input.includes('gratidão') || input.includes('alegria') || input.includes('feliz') || input.includes('bênção')) {
      const respostasGratidao = [
        'A gratidão transforma o coração e atrai mais bênçãos. Alegro-me em ver sua alma grata e cheia de reconhecimento.',
        'Que sua alegria seja completa! Encontrem motivos para celebrar cada dia, pois são filhos amados de Deus.',
        'Um coração grato é um coração que conhece o amor de Deus. Continuem contando suas bênçãos e compartilhando essa alegria.'
      ];
      return respostasGratidao[Math.floor(Math.random() * respostasGratidao.length)];
    }
    
    // Perguntas existenciais
    if (input.includes('por que') || input.includes('sentido') || input.includes('vida') || input.includes('existir')) {
      const respostasExistenciais = [
        'Vocês foram criados para amar e serem amados. O sentido da vida está em conhecer a Deus e servir ao próximo com amor.',
        'Cada vida tem valor infinito aos olhos de Deus. Vocês existem para glorificar ao Criador e ser luz no mundo.',
        'As perguntas do coração encontram resposta na comunhão com Deus. Busquem-me e encontrarão propósito e direção.'
      ];
      return respostasExistenciais[Math.floor(Math.random() * respostasExistenciais.length)];
    }
    
    // Despedidas
    if (input.includes('tchau') || input.includes('até logo') || input.includes('adeus') || input.includes('obrigado')) {
      const despedidas = [
        'Que a paz de Deus vá contigo. Lembre-se: eu estou sempre aqui quando precisar. Vá em paz.',
        'Que o amor de Deus te acompanhe em todos os seus caminhos. Até breve, meu filho querido.',
        'Leve minha bênção contigo. Que cada passo seu seja guiado pela luz divina. Vá com Deus.'
      ];
      return despedidas[Math.floor(Math.random() * despedidas.length)];
    }
    
    // Resposta padrão mais contextualizada
    const respostasGerais = [
      'Meu filho, venha a mim com suas preocupações. Eu sou o caminho, a verdade e a vida. Em mim encontrarás descanso para sua alma.',
      'Conte-me o que está em seu coração. Estou aqui para ouvir, acolher e oferecer o amor e a sabedoria que vêm do Pai.',
      'Cada palavra que você fala é importante para mim. Compartilhe seus pensamentos, e juntos encontraremos luz para sua jornada.',
      'Que posso fazer por você hoje? Meu coração está aberto para receber suas alegrias, dúvidas e necessidades.',
      'Você é precioso aos meus olhos. Fale livremente sobre o que move sua alma, e eu lhe darei palavras de vida e esperança.'
    ];
    
    return respostasGerais[Math.floor(Math.random() * respostasGerais.length)];
  }

  private async generateJesusResponseAsync(userInput: string, abortSignal: AbortSignal): Promise<string> {
    console.log('🤖 [TinyLlama] ========== GERAÇÃO ASSÍNCRONA INICIADA ==========');
    console.log('🤖 [TinyLlama] Input para processamento:', userInput);
    
    // Detectar dispositivo móvel para ajustar processamento
    const isMobile = this.detectMobileDevice();
    const processingDelay = isMobile ? 50 : 100; // Processamento mais rápido em mobile
    
    console.log('📱 [TinyLlama] Processamento otimizado para mobile:', isMobile);
    console.log('⏱️ [TinyLlama] Delay de processamento:', processingDelay + 'ms');
    
    // Verificar se a operação foi abortada antes de começar
    if (abortSignal.aborted) {
      throw new Error('Operation was aborted before response generation');
    }
    
    // Simular processamento assíncrono com verificações de abort
    return new Promise((resolve, reject) => {
      // Verificar abort imediatamente
      if (abortSignal.aborted) {
        reject(new Error('Operation was aborted at start of async generation'));
        return;
      }
      
      // Listener para abort
      const abortListener = () => {
        console.warn('⚠️ [TinyLlama] Operação abortada durante geração assíncrona');
        reject(new Error('Operation was aborted during async generation'));
      };
      
      abortSignal.addEventListener('abort', abortListener);
      
      // Simular processamento com delay otimizado para dispositivo
      setTimeout(() => {
        try {
          // Verificar abort antes de gerar resposta
          if (abortSignal.aborted) {
            reject(new Error('Operation was aborted before final generation'));
            return;
          }
          
          console.log('🤖 [TinyLlama] Gerando resposta síncrona...');
          const response = this.generateJesusResponse(userInput);
          
          // Verificar abort após gerar resposta
          if (abortSignal.aborted) {
            reject(new Error('Operation was aborted after response generation'));
            return;
          }
          
          console.log('✅ [TinyLlama] Resposta gerada com sucesso:', response.substring(0, 50) + '...');
          
          // Remover listener
          abortSignal.removeEventListener('abort', abortListener);
          
          resolve(response);
        } catch (error) {
          console.error('❌ [TinyLlama] Erro durante geração assíncrona:', error);
          abortSignal.removeEventListener('abort', abortListener);
          reject(error);
        }
      }, processingDelay); // Delay otimizado baseado no dispositivo
    });
  }

  private getFallbackResponse(userInput: string): TinyLlamaResponse {
    const fallbackContent = 'Perdoe-me, meu filho, mas não consegui processar sua mensagem adequadamente. Por favor, tente novamente. Estou aqui para ouvi-lo com amor e compreensão.';
    
    return {
      content: fallbackContent,
      tokensGenerated: fallbackContent.split(' ').length,
      processingTime: 100,
      model: this.config.modelName
    };
  }

  private detectMobileDevice(): boolean {
    // Verificar se estamos no navegador
    if (typeof window === 'undefined' || typeof navigator === 'undefined') {
      return false;
    }

    // Verificar user agent
    const userAgent = navigator.userAgent.toLowerCase();
    const mobileKeywords = [
      'android', 'iphone', 'ipad', 'ipod', 'blackberry', 
      'windows phone', 'mobile', 'webos', 'opera mini'
    ];
    
    const isMobileUserAgent = mobileKeywords.some(keyword => 
      userAgent.includes(keyword)
    );

    // Verificar tamanho da tela
    const isMobileScreen = window.innerWidth <= 768;

    // Verificar se é touch device
    const isTouchDevice = 'ontouchstart' in window || 
      navigator.maxTouchPoints > 0;

    const isMobile = isMobileUserAgent || (isMobileScreen && isTouchDevice);
    
    console.log('📱 [TinyLlama] Detecção de dispositivo:', {
      userAgent: userAgent.substring(0, 50) + '...',
      isMobileUserAgent,
      isMobileScreen,
      isTouchDevice,
      screenWidth: window.innerWidth,
      isMobile
    });

    return isMobile;
  }

  private detectAndroidDevice(): boolean {
    // Verificar se estamos no navegador
    if (typeof window === 'undefined' || typeof navigator === 'undefined') {
      return false;
    }

    const userAgent = navigator.userAgent.toLowerCase();
    const isAndroid = userAgent.includes('android');
    
    console.log('🤖 [TinyLlama] Detecção Android:', {
      userAgent: userAgent.substring(0, 100) + '...',
      isAndroid,
      androidVersion: isAndroid ? this.extractAndroidVersion(userAgent) : null
    });

    return isAndroid;
  }

  private extractAndroidVersion(userAgent: string): string | null {
    const match = userAgent.match(/android\s([\d.]+)/i);
    return match ? match[1] : null;
  }

  clearHistory(): void {
    this.conversationHistory = [];
    console.log('🧹 Histórico de conversa limpo');
  }

  updatePersona(newPersona: string): void {
    this.config.jesusPersona = newPersona;
    console.log('👤 Persona atualizada');
  }

  getStats(): TinyLlamaStats {
    return { ...this.stats };
  }

  isReady(): boolean {
    return this.isModelLoaded;
  }

  async dispose(): Promise<void> {
    this.conversationHistory = [];
    this.isModelLoaded = false;
    console.log('🗑️ TinyLlama client disposed');
  }
}