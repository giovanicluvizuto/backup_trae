/**
 * Web Speech API Manager - Otimizado para Android
 * Gerencia reconhecimento de fala (STT) e síntese de voz (TTS) nativos do navegador
 * Compatível com Android e navegadores modernos
 */

// Importar tipos globais da Web Speech API
import '../types/web-speech-api.d.ts';
// Importar TTS nativo corrigido
import { falarTexto } from './native-tts';

export interface WebSpeechConfig {
  // Configurações de reconhecimento de fala
  recognition: {
    continuous: boolean;
    interimResults: boolean;
    lang: string;
    maxAlternatives: number;
  };
  
  // Configurações de síntese de fala
  synthesis: {
    lang: string;
    rate: number;
    pitch: number;
    volume: number;
    voiceName?: string;
  };
}

export interface WebSpeechEvents {
  onSpeechStart: () => void;
  onSpeechEnd: () => void;
  onSpeechResult: (text: string, isFinal: boolean) => void;
  onSpeechError: (error: string) => void;
  onSpeakStart: () => void;
  onSpeakEnd: () => void;
  onSpeakError: (error: string) => void;
}

const DEFAULT_CONFIG: WebSpeechConfig = {
  recognition: {
    continuous: true,
    interimResults: true,
    lang: 'pt-BR',
    maxAlternatives: 1
  },
  synthesis: {
    lang: 'pt-BR',
    rate: 0.9,
    pitch: 1.0,
    volume: 1.0
  }
};

export class WebSpeechManager {
  private recognition: SpeechRecognition | null = null;
  private synthesis: SpeechSynthesis | null = null;
  private config: WebSpeechConfig;
  private events: Partial<WebSpeechEvents> = {};
  private isListening = false;
  private isSpeaking = false;
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private availableVoices: SpeechSynthesisVoice[] = [];
  private preferredVoice: SpeechSynthesisVoice | null = null;
  private wasListeningBeforeSpeech = false;
  private lastStartTime = 0;
  private androidRetryCount = 0;
  private maxAndroidRetries = 3;
  private androidRetryDelay = 500;

  // Propriedades para o sistema de chunking
  private chunkQueue: string[] = [];
  private isProcessingChunks = false;
  private chunkIndex = 0;
  private totalChunks = 0;

  // 🚨 NOVA PROPRIEDADE: AudioContext para verificação de estado
  private audioContext: AudioContext | null = null;
  
  // Propriedades para detecção de dispositivo
  private isAndroid = /Android/i.test(navigator.userAgent);
  private isMobile = /Mobile|Android|iPhone|iPad/i.test(navigator.userAgent);

  constructor(config: Partial<WebSpeechConfig> = {}) {
    this.config = { ...DEFAULT_CONFIG, ...config };
    this.initializeWebSpeech();
  }

  /**
   * Inicializa as APIs de Web Speech
   */
  private initializeWebSpeech(): void {
    if (!this.checkBrowserSupport()) {
      throw new Error('Web Speech API não é suportada neste navegador');
    }
    
    this.initializeSpeechRecognition();
    this.initializeSpeechSynthesis();
  }

  /**
   * Verifica suporte do navegador
   */
  private checkBrowserSupport(): boolean {
    const hasRecognition = 'SpeechRecognition' in window || 'webkitSpeechRecognition' in window;
    const hasSynthesis = 'speechSynthesis' in window;
    const isAndroid = /Android/i.test(navigator.userAgent);
    const isHTTPS = window.location.protocol === 'https:';
    
    console.log('🔍 [checkBrowserSupport] Verificação detalhada:', {
      recognition: hasRecognition,
      synthesis: hasSynthesis,
      isAndroid,
      isHTTPS,
      SpeechRecognition: typeof window.SpeechRecognition,
      webkitSpeechRecognition: typeof window.webkitSpeechRecognition,
      speechSynthesis: typeof window.speechSynthesis,
      userAgent: navigator.userAgent.substring(0, 100)
    });
    
    // CORREÇÃO: Se ambas as APIs estão disponíveis, sempre retornar true
    if (hasRecognition && hasSynthesis) {
      console.log('✅ [checkBrowserSupport] Ambas APIs disponíveis - SUPORTADO');
      return true;
    }
    
    // Para Android, ser mais tolerante mesmo com suporte parcial
    if (isAndroid && (hasRecognition || hasSynthesis)) {
      console.log('✅ [Android] Suporte parcial detectado - ATIVANDO');
      return true;
    }
    
    console.log('❌ [checkBrowserSupport] APIs não disponíveis');
    return false;
  }

  /**
   * Inicializa SpeechRecognition
   */
  private initializeSpeechRecognition(): void {
    const SpeechRecognitionClass = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (!SpeechRecognitionClass) {
      throw new Error('SpeechRecognition não disponível');
    }

    this.recognition = new SpeechRecognitionClass();
    
    // Configurações específicas para Android
    const isAndroid = /Android/i.test(navigator.userAgent);
    
    if (isAndroid) {
      console.log('📱 [Android] Aplicando configurações específicas para Android');
      this.recognition.continuous = true; // Mudando para true no Android
      this.recognition.interimResults = true;
      this.recognition.maxAlternatives = 1;
      
      // Configurações adicionais para Android
      try {
        if (this.recognition && typeof this.recognition.grammars !== 'undefined') {
          this.recognition.grammars = null;
        }
      } catch (error) {
        console.log('📱 [Android] Grammars não suportado, continuando...');
      }
    } else {
      this.recognition.continuous = this.config.recognition.continuous;
      this.recognition.interimResults = this.config.recognition.interimResults;
    }
    
    this.recognition.lang = this.config.recognition.lang;
    this.recognition.maxAlternatives = this.config.recognition.maxAlternatives;

    this.recognition.onstart = () => {
      const isAndroid = /Android/i.test(navigator.userAgent);
      console.log('🎤 Reconhecimento de fala iniciado');
      console.log('📱 [ANDROID DEBUG] onstart - isAndroid:', isAndroid);
      console.log('📱 [ANDROID DEBUG] onstart - timestamp:', new Date().toISOString());
      console.log('📱 [ANDROID DEBUG] onstart - recognition.continuous:', this.recognition?.continuous);
      console.log('📱 [ANDROID DEBUG] onstart - recognition.interimResults:', this.recognition?.interimResults);
      
      this.isListening = true;
      this.events.onSpeechStart?.();
    };

    this.recognition.onend = () => {
      const isAndroid = /Android/i.test(navigator.userAgent);
      const timeSinceStart = Date.now() - (this.lastStartTime || 0);
      
      console.log('🎤 Reconhecimento de fala finalizado');
      console.log('📱 [ANDROID DEBUG] onend - isAndroid:', isAndroid);
      console.log('📱 [ANDROID DEBUG] onend - timestamp:', new Date().toISOString());
      console.log('📱 [ANDROID DEBUG] onend - tempo desde onstart:', timeSinceStart, 'ms');
      console.log('📱 [ANDROID DEBUG] onend - isListening antes:', this.isListening);
      console.log('📱 [ANDROID DEBUG] onend - androidRetryCount:', this.androidRetryCount);
      
      // Se é Android e terminou muito rápido (menos de 1 segundo), tentar novamente
      if (isAndroid && timeSinceStart < 1000 && this.androidRetryCount < this.maxAndroidRetries) {
        console.log('🔄 [ANDROID RETRY] Reconhecimento terminou muito rápido, tentando novamente...');
        console.log('🔄 [ANDROID RETRY] Tentativa:', this.androidRetryCount + 1, 'de', this.maxAndroidRetries);
        
        this.androidRetryCount++;
        
        // Aguardar um pouco antes de tentar novamente
        setTimeout(() => {
          console.log('🔄 [ANDROID RETRY] Reiniciando reconhecimento...');
          try {
            this.lastStartTime = Date.now();
            this.recognition?.start();
          } catch (error) {
            console.error('❌ [ANDROID RETRY] Erro ao reiniciar:', error);
            this.isListening = false;
            this.events.onSpeechEnd?.();
          }
        }, this.androidRetryDelay);
        
        return; // Não chamar onSpeechEnd ainda
      }
      
      // Reset do contador se chegou até aqui
      this.androidRetryCount = 0;
      
      this.isListening = false;
      this.events.onSpeechEnd?.();
    };

    this.recognition.onresult = (event: SpeechRecognitionEvent) => {
      const results = event.results;
      const lastResult = results[results.length - 1];
      const transcript = lastResult[0].transcript;
      const isFinal = lastResult.isFinal;

      console.log('🎤 Resultado:', { transcript, isFinal });
      this.events.onSpeechResult?.(transcript, isFinal);
    };

    this.recognition.onerror = (event: SpeechRecognitionErrorEvent) => {
      const isAndroid = /Android/i.test(navigator.userAgent);
      console.error('❌ Erro no reconhecimento:', event.error);
      console.log('📱 [ANDROID DEBUG] onerror - isAndroid:', isAndroid);
      console.log('📱 [ANDROID DEBUG] onerror - timestamp:', new Date().toISOString());
      console.log('📱 [ANDROID DEBUG] onerror - error type:', event.error);
      console.log('📱 [ANDROID DEBUG] onerror - tempo desde onstart:', Date.now() - (this.lastStartTime || 0), 'ms');
      console.log('📱 [ANDROID DEBUG] onerror - event details:', event);
      
      this.isListening = false;
      
      // Tratar erro 'not-allowed' especificamente
      if (event.error === 'not-allowed') {
        const isMobile = /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
        const errorMessage = isMobile 
          ? 'Permissão de microfone negada. Toque no ícone do microfone na barra do navegador e permita o acesso.'
          : 'Permissão de microfone negada. Clique no ícone do microfone na barra do navegador e permita o acesso.';
        this.events.onSpeechError?.(errorMessage);
      } else {
        // Outros erros mantêm a mensagem original
        this.events.onSpeechError?.(event.error);
      }
    };

    console.log('✅ SpeechRecognition inicializado');
  }

  /**
   * Inicializa Speech Synthesis (TTS)
   */
  private initializeSpeechSynthesis(): void {
    if (!window.speechSynthesis) {
      console.error('❌ SpeechSynthesis não disponível');
      return;
    }

    this.synthesis = window.speechSynthesis;
    
    // Carregar vozes disponíveis
    this.loadAvailableVoices();

    // Event listener para quando vozes são carregadas
    if (speechSynthesis.onvoiceschanged !== undefined) {
      speechSynthesis.onvoiceschanged = () => {
        this.loadAvailableVoices();
      };
    }

    console.log('✅ SpeechSynthesis inicializado');
  }

  /**
   * Carrega vozes disponíveis e seleciona a melhor para português brasileiro
   */
  private loadAvailableVoices(): void {
    this.availableVoices = speechSynthesis.getVoices();
    
    console.log('🔊 Vozes disponíveis:', this.availableVoices.map(v => ({
      name: v.name,
      lang: v.lang,
      gender: v.name.toLowerCase().includes('male') ? 'male' : 'female'
    })));

    // Buscar melhor voz para português brasileiro
    this.selectBestVoice();
  }

  /**
   * Seleciona a melhor voz disponível para português brasileiro
   */
  private selectBestVoice(): void {
    const ptBRVoices = this.availableVoices.filter(voice => 
      voice.lang.startsWith('pt-BR') || voice.lang.startsWith('pt')
    );

    if (ptBRVoices.length > 0) {
      // Preferir vozes masculinas para Jesus
      const maleVoices = ptBRVoices.filter(voice => 
        voice.name.toLowerCase().includes('male') ||
        voice.name.toLowerCase().includes('masculin') ||
        voice.name.toLowerCase().includes('homem')
      );

      this.preferredVoice = maleVoices[0] || ptBRVoices[0];
    } else {
      // Fallback para qualquer voz disponível
      this.preferredVoice = this.availableVoices[0] || null;
    }

    if (this.preferredVoice) {
      console.log('🔊 Voz selecionada:', {
        name: this.preferredVoice.name,
        lang: this.preferredVoice.lang
      });
    } else {
      console.warn('⚠️ Nenhuma voz disponível encontrada');
    }
  }

  /**
   * Inicia o reconhecimento de fala
   */
  public startListening(): Promise<void> {
    return new Promise(async (resolve, reject) => {
      console.log('🎤 [WebSpeech] ========== INICIANDO RECONHECIMENTO ==========');
      console.log('🎤 [WebSpeech] Timestamp:', new Date().toISOString());
      console.log('🎤 [WebSpeech] Estado atual isListening:', this.isListening);
      console.log('🎤 [WebSpeech] Estado atual isSpeaking:', this.isSpeaking);
      console.log('🎤 [WebSpeech] Recognition disponível:', !!this.recognition);
      
      if (!this.recognition) {
        console.error('❌ [WebSpeech] SpeechRecognition não inicializado');
        reject(new Error('SpeechRecognition não inicializado'));
        return;
      }

      if (this.isListening) {
        console.log('⚠️ [WebSpeech] Reconhecimento já está ativo - resolvendo imediatamente');
        resolve();
        return;
      }

      try {
        // Parar síntese se estiver falando
        if (this.isSpeaking) {
          console.log('🛑 [WebSpeech] Parando síntese antes de iniciar reconhecimento');
          this.stopSpeaking();
        }

        // Verificar se é Android e solicitar permissões explicitamente
        const isAndroid = /Android/i.test(navigator.userAgent);
        
        if (isAndroid) {
          console.log('📱 [Android] Solicitando permissões de microfone...');
          console.log('📱 [Android] navigator.mediaDevices disponível:', !!navigator.mediaDevices);
          console.log('📱 [Android] getUserMedia disponível:', !!navigator.mediaDevices?.getUserMedia);
          
          try {
            // Verificar se as APIs estão disponíveis
            if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
              throw new Error('MediaDevices API não disponível');
            }

            // Verificar permissões primeiro
            if (navigator.permissions) {
              try {
                const permissionStatus = await navigator.permissions.query({ name: 'microphone' as PermissionName });
                console.log('📱 [Android] Status da permissão:', permissionStatus.state);
                
                if (permissionStatus.state === 'denied') {
                  throw new Error('Permissão de microfone negada pelo usuário');
                }
              } catch (permCheckError) {
                console.log('📱 [Android] Não foi possível verificar permissões:', permCheckError);
              }
            }

            // Solicitar permissão explícita no Android
            console.log('📱 [Android] Chamando getUserMedia...');
            const stream = await navigator.mediaDevices.getUserMedia({ 
              audio: {
                echoCancellation: true,
                noiseSuppression: true,
                autoGainControl: true
              }
            });
            console.log('✅ [Android] Permissão de microfone concedida');
            console.log('📱 [Android] Stream obtido:', stream);
            console.log('📱 [Android] Audio tracks:', stream.getAudioTracks().length);
            
            // Parar o stream imediatamente, só precisávamos da permissão
            stream.getTracks().forEach(track => {
              console.log('📱 [Android] Parando track:', track.label);
              track.stop();
            });
            
            // Aguardar um pouco para o Android processar a permissão
            await new Promise(resolve => setTimeout(resolve, 200));
          } catch (permError) {
            console.error('❌ [Android] Erro ao solicitar permissão:', permError);
            console.error('❌ [Android] Tipo do erro:', permError.name);
            console.error('❌ [Android] Mensagem do erro:', permError.message);
            reject(new Error(`Permissão de microfone negada no Android: ${permError.message}`));
            return;
          }
        }

        console.log('🚀 [WebSpeech] Chamando recognition.start()');
        this.lastStartTime = Date.now();
        this.androidRetryCount = 0; // Reset do contador
        this.recognition.start();
        console.log('✅ [WebSpeech] recognition.start() executado com sucesso');
        resolve();
      } catch (error) {
        console.error('❌ [WebSpeech] Erro ao iniciar reconhecimento:', error);
        console.error('❌ [WebSpeech] Tipo do erro:', typeof error);
        console.error('❌ [WebSpeech] Stack:', error.stack);
        reject(error);
      }
    });
  }

  /**
   * Para o reconhecimento de fala
   */
  public stopListening(): void {
    if (this.recognition && this.isListening) {
      this.recognition.stop();
    }
  }

  /**
   * Divide texto em chunks inteligentes para evitar o bug de 15 segundos do Chrome
   */
  private createTextChunks(text: string, maxChunkSize: number = 150): string[] {
    console.log('🧩 [WebSpeech] ========== CRIANDO CHUNKS INTELIGENTES ==========');
    console.log('🧩 [WebSpeech] Texto original:', text.length, 'caracteres');
    console.log('🧩 [WebSpeech] Tamanho máximo por chunk:', maxChunkSize);

    if (text.length <= maxChunkSize) {
      console.log('🧩 [WebSpeech] Texto pequeno, não precisa dividir');
      return [text];
    }

    const chunks: string[] = [];
    let currentChunk = '';
    
    // Dividir por sentenças primeiro
    const sentences = text.split(/([.!?]+\s*)/);
    
    for (let i = 0; i < sentences.length; i++) {
      const sentence = sentences[i];
      
      // Se adicionar esta sentença ultrapassar o limite
      if (currentChunk.length + sentence.length > maxChunkSize) {
        // Se o chunk atual não está vazio, adicionar à lista
        if (currentChunk.trim()) {
          chunks.push(currentChunk.trim());
          currentChunk = '';
        }
        
        // Se a sentença atual é muito grande, dividir por palavras
        if (sentence.length > maxChunkSize) {
          const words = sentence.split(' ');
          let wordChunk = '';
          
          for (const word of words) {
            if (wordChunk.length + word.length + 1 > maxChunkSize) {
              if (wordChunk.trim()) {
                chunks.push(wordChunk.trim());
                wordChunk = '';
              }
            }
            wordChunk += (wordChunk ? ' ' : '') + word;
          }
          
          if (wordChunk.trim()) {
            currentChunk = wordChunk;
          }
        } else {
          currentChunk = sentence;
        }
      } else {
        currentChunk += sentence;
      }
    }
    
    // Adicionar o último chunk se não estiver vazio
    if (currentChunk.trim()) {
      chunks.push(currentChunk.trim());
    }

    console.log('🧩 [WebSpeech] Chunks criados:', chunks.length);
    chunks.forEach((chunk, index) => {
      console.log(`🧩 [WebSpeech] Chunk ${index + 1}:`, chunk.length, 'chars -', chunk.substring(0, 50) + '...');
    });

    return chunks;
  }

  /**
   * Processa um chunk individual usando o native-tts corrigido
   */
  private async processSingleChunk(chunk: string, chunkIndex: number, totalChunks: number): Promise<void> {
    try {
      console.log(`🎵 [WebSpeech] ========== PROCESSANDO CHUNK ${chunkIndex + 1}/${totalChunks} ==========`);
      console.log('🎵 [WebSpeech] Chunk:', chunk);
      console.log('🎵 [WebSpeech] Tamanho:', chunk.length, 'caracteres');
      console.log('🎵 [WebSpeech] Timestamp:', new Date().toISOString());
      console.log('🔧 [WebSpeech] Usando native-tts.ts corrigido para síntese');

      // Disparar evento onSpeakStart apenas no primeiro chunk
      if (chunkIndex === 0 && this.events.onSpeakStart) {
        console.log('🎯 [WebSpeech] Disparando onSpeakStart (primeiro chunk)');
        this.events.onSpeakStart();
      }

      // 🚨 USAR O NATIVE-TTS CORRIGIDO 🚨
      console.log(`🎬 [WebSpeech] Chamando falarTexto() para chunk ${chunkIndex + 1}`);
      const startTime = Date.now();
      
      await falarTexto(chunk);
      
      const endTime = Date.now();
      const duration = endTime - startTime;
      
      console.log(`✅ [WebSpeech] Chunk ${chunkIndex + 1}/${totalChunks} CONCLUÍDO via native-tts`);
      console.log(`✅ [WebSpeech] Duração: ${(duration / 1000).toFixed(2)}s`);
      console.log(`✅ [WebSpeech] Timestamp fim: ${new Date().toISOString()}`);

      // Disparar evento onSpeakEnd apenas no último chunk
      if (chunkIndex === totalChunks - 1) {
        console.log('🎯 [WebSpeech] Disparando onSpeakEnd (último chunk)');
        console.log('🎯 [WebSpeech] SÍNTESE COMPLETA - Todos os chunks processados via native-tts!');
        if (this.events.onSpeakEnd) {
          this.events.onSpeakEnd();
        }
      }

    } catch (error) {
      console.error(`❌ [WebSpeech] Erro no chunk ${chunkIndex + 1}/${totalChunks} via native-tts:`, error);
      
      // Disparar evento onSpeakError
      if (this.events.onSpeakError) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        this.events.onSpeakError(errorMessage);
      }
      
      throw error;
    }
  }

  /**
   * FUNÇÃO LEGADA - Mantida para compatibilidade mas não usada
   */
  private async processSingleChunkLegacy(chunk: string, chunkIndex: number, totalChunks: number): Promise<void> {
    return new Promise((resolve, reject) => {
      try {
        console.log(`🎵 [WebSpeech] ========== PROCESSANDO CHUNK LEGADO ${chunkIndex + 1}/${totalChunks} ==========`);

        // Criar utterance para este chunk
        const utterance = new SpeechSynthesisUtterance(chunk);
        utterance.lang = this.config.synthesis.lang;
        utterance.rate = this.config.synthesis.rate;
        utterance.pitch = this.config.synthesis.pitch;
        utterance.volume = this.config.synthesis.volume;

        // Validar e definir voz com fallback robusto
        if (this.preferredVoice) {
          // Verificar se a voz ainda está disponível
          const currentVoices = speechSynthesis.getVoices();
          const voiceStillAvailable = currentVoices.find(v => 
            v.name === this.preferredVoice!.name && v.lang === this.preferredVoice!.lang
          );
          
          if (voiceStillAvailable) {
            utterance.voice = this.preferredVoice;
            console.log(`🔊 [WebSpeech] Usando voz: ${this.preferredVoice.name} (${this.preferredVoice.lang})`);
          } else {
            console.warn('⚠️ [WebSpeech] Voz preferida não disponível, recarregando vozes...');
            this.loadAvailableVoices();
            if (this.preferredVoice) {
              utterance.voice = this.preferredVoice;
              console.log(`🔊 [WebSpeech] Nova voz selecionada: ${this.preferredVoice.name}`);
            } else {
              console.warn('⚠️ [WebSpeech] Nenhuma voz disponível, usando voz padrão do sistema');
            }
          }
        } else {
          console.warn('⚠️ [WebSpeech] Nenhuma voz preferida definida, tentando recarregar...');
          this.loadAvailableVoices();
          if (this.preferredVoice) {
            utterance.voice = this.preferredVoice;
            console.log(`🔊 [WebSpeech] Voz carregada: ${this.preferredVoice.name}`);
          } else {
            console.warn('⚠️ [WebSpeech] Usando voz padrão do sistema');
          }
        }

        let speechStartTime: number;

        utterance.onstart = () => {
          speechStartTime = Date.now();
          console.log(`▶️ [WebSpeech] Chunk ${chunkIndex + 1}/${totalChunks} INICIADO`);
          console.log(`▶️ [WebSpeech] Timestamp início: ${new Date().toISOString()}`);
          
          // 🚨 LOGS DETALHADOS NO INÍCIO DA REPRODUÇÃO
          console.log('🔊 [WebSpeech] Estado speechSynthesis no onstart:');
          console.log('🔊 [WebSpeech] - speaking:', window.speechSynthesis?.speaking || false);
          console.log('🔊 [WebSpeech] - pending:', window.speechSynthesis?.pending || false);
          console.log('🔊 [WebSpeech] - paused:', window.speechSynthesis?.paused || false);
          
          if (this.audioContext) {
            console.log('🎵 [WebSpeech] Estado AudioContext no onstart:');
            console.log('🎵 [WebSpeech] - state:', this.audioContext.state);
            console.log('🎵 [WebSpeech] - currentTime:', this.audioContext.currentTime);
          }
          
          // Disparar evento onSpeakStart apenas no primeiro chunk
          if (chunkIndex === 0 && this.events.onSpeakStart) {
            console.log('🎯 [WebSpeech] Disparando onSpeakStart (primeiro chunk)');
            this.events.onSpeakStart();
          }
        };

        utterance.onend = () => {
          const speechEndTime = Date.now();
          const speechDuration = speechStartTime ? speechEndTime - speechStartTime : 0;
          
          console.log(`✅ [WebSpeech] Chunk ${chunkIndex + 1}/${totalChunks} CONCLUÍDO`);
          console.log(`✅ [WebSpeech] Duração: ${(speechDuration / 1000).toFixed(2)}s`);
          console.log(`✅ [WebSpeech] Timestamp fim: ${new Date().toISOString()}`);
          
          // 🚨 LOGS DETALHADOS NO FIM DA REPRODUÇÃO
          console.log('🔊 [WebSpeech] Estado speechSynthesis no onend:');
          console.log('🔊 [WebSpeech] - speaking:', window.speechSynthesis?.speaking || false);
          console.log('🔊 [WebSpeech] - pending:', window.speechSynthesis?.pending || false);
          console.log('🔊 [WebSpeech] - paused:', window.speechSynthesis?.paused || false);
          
          if (this.audioContext) {
            console.log('🎵 [WebSpeech] Estado AudioContext no onend:');
            console.log('🎵 [WebSpeech] - state:', this.audioContext.state);
            console.log('🎵 [WebSpeech] - currentTime:', this.audioContext.currentTime);
          }
          
          // Disparar evento onSpeakEnd apenas no último chunk
          if (chunkIndex === totalChunks - 1) {
            console.log('🎯 [WebSpeech] Disparando onSpeakEnd (último chunk)');
            console.log('🎯 [WebSpeech] SÍNTESE COMPLETA - Todos os chunks processados!');
            if (this.events.onSpeakEnd) {
              this.events.onSpeakEnd();
            }
          }
          
          resolve();
        };

        utterance.onerror = (event) => {
          console.error(`❌ [WebSpeech] ERRO no chunk ${chunkIndex + 1}/${totalChunks}:`, event.error);
          console.error(`❌ [WebSpeech] Timestamp erro: ${new Date().toISOString()}`);
          console.error(`❌ [WebSpeech] Detalhes do erro:`, {
            error: event.error,
            type: event.type,
            target: event.target,
            currentTime: event.currentTarget ? (event.currentTarget as any).currentTime : 'N/A'
          });
          
          // 🚨 LOGS DETALHADOS DO ESTADO NO ERRO
          console.error('🔊 [WebSpeech] Estado speechSynthesis no onerror:');
          console.error('🔊 [WebSpeech] - speaking:', window.speechSynthesis?.speaking || false);
          console.error('🔊 [WebSpeech] - pending:', window.speechSynthesis?.pending || false);
          console.error('🔊 [WebSpeech] - paused:', window.speechSynthesis?.paused || false);
          
          if (this.audioContext) {
            console.error('🎵 [WebSpeech] Estado AudioContext no onerror:');
            console.error('🎵 [WebSpeech] - state:', this.audioContext.state);
            console.error('🎵 [WebSpeech] - currentTime:', this.audioContext.currentTime);
          }
          
          // Logs específicos para Android/Mobile
          const isAndroid = /Android/i.test(navigator.userAgent);
          const isMobile = /Mobile|Android|iPhone|iPad/i.test(navigator.userAgent);
          if (isAndroid || isMobile) {
            console.error('📱 [WebSpeech] Erro em dispositivo móvel/Android detectado');
            console.error('📱 [WebSpeech] User Agent:', navigator.userAgent);
          }
          
          // Mapear erros específicos para mensagens mais amigáveis
          let errorMessage = event.error;
          switch (event.error) {
            case 'network':
              errorMessage = 'Erro de conexão durante a síntese de voz. Verifique sua internet.';
              break;
            case 'synthesis-failed':
              errorMessage = 'Falha na síntese de voz. Tente novamente em alguns segundos.';
              break;
            case 'synthesis-unavailable':
              errorMessage = 'Síntese de voz não disponível no momento.';
              break;
            case 'voice-unavailable':
              errorMessage = 'Voz selecionada não está disponível.';
              break;
            case 'not-allowed':
              errorMessage = 'Permissão de áudio negada. Permita a reprodução de áudio no navegador.';
              break;
            default:
              errorMessage = 'Erro na reprodução de áudio. Verifique o volume e tente novamente.';
          }
          
          // Disparar evento onSpeakError
          if (this.events.onSpeakError) {
            this.events.onSpeakError(errorMessage);
          }
          
          reject(new Error(errorMessage));
        };

        // 🚨 SOLUÇÃO DEFINITIVA: SEMPRE cancelar antes de speak() 🚨
        console.log(`🔧 [WebSpeech] Cancelando sínteses anteriores para chunk ${chunkIndex + 1}`);
        window.speechSynthesis.cancel();
        
        // Para Android, aguardar um pouco mais
        const cancelDelay = isAndroid ? 200 : 100;
        setTimeout(() => {
          try {
            // Validação final antes da execução
            if (!this.synthesis) {
              throw new Error('Speech synthesis não está disponível');
            }
            
            if (!window.speechSynthesis) {
              throw new Error('Window speechSynthesis não está disponível');
            }
            
            // Verificar se o speechSynthesis não está em estado de erro
            if (window.speechSynthesis.speaking && window.speechSynthesis.pending) {
              console.warn('⚠️ [WebSpeech] SpeechSynthesis ocupado, aguardando...');
              window.speechSynthesis.cancel();
              setTimeout(() => {
                this.synthesis!.speak(utterance);
              }, 100);
            } else {
              console.log(`🎬 [WebSpeech] Executando speak() para chunk ${chunkIndex + 1}`);
              this.synthesis!.speak(utterance);
            }
          } catch (error) {
            console.error(`❌ [WebSpeech] Erro ao executar speak() no chunk ${chunkIndex + 1}:`, error);
            reject(error);
          }
        }, cancelDelay);

      } catch (error) {
        console.error(`❌ [WebSpeech] Erro geral no chunk ${chunkIndex + 1}:`, error);
        reject(error);
      }
    });
  }

  /**
   * Processa a fila de chunks sequencialmente
   */
  private async processChunkQueue(): Promise<void> {
    if (this.isProcessingChunks || this.chunkQueue.length === 0) {
      return;
    }

    this.isProcessingChunks = true;
    this.chunkIndex = 0;
    this.totalChunks = this.chunkQueue.length;

    console.log('🚀 [WebSpeech] ========== INICIANDO PROCESSAMENTO DE CHUNKS ==========');
    console.log('🚀 [WebSpeech] Total de chunks:', this.totalChunks);

    try {
      for (let i = 0; i < this.chunkQueue.length; i++) {
        const chunk = this.chunkQueue[i];
        this.chunkIndex = i;
        
        console.log(`🎯 [WebSpeech] Processando chunk ${i + 1}/${this.totalChunks}`);
        await this.processSingleChunk(chunk, i, this.totalChunks);
        
        // Pequena pausa entre chunks para garantir que o anterior terminou
        if (i < this.chunkQueue.length - 1) {
          console.log('⏳ [WebSpeech] Aguardando 300ms antes do próximo chunk...');
          await new Promise(resolve => setTimeout(resolve, 300));
        }
      }
      
      console.log('🎉 [WebSpeech] ========== TODOS OS CHUNKS PROCESSADOS ==========');
      
    } catch (error) {
      console.error('❌ [WebSpeech] Erro durante processamento de chunks:', error);
      throw error;
    } finally {
      this.isProcessingChunks = false;
      this.chunkQueue = [];
      this.chunkIndex = 0;
      this.totalChunks = 0;
      this.isSpeaking = false;
    }
  }

  /**
   * Sintetiza texto em voz com sistema de chunking inteligente
   */
  public async speak(text: string): Promise<void> {
    try {
      // 🚨 LOGS CRÍTICOS NO INÍCIO DA FUNÇÃO SPEAK 🚨
      console.log('🎤 [WebSpeech] ========== FUNÇÃO SPEAK CHAMADA ==========');
      console.log('🎤 [WebSpeech] Timestamp:', new Date().toISOString());
      console.log('🎤 [WebSpeech] Texto recebido:', text);
      console.log('🎤 [WebSpeech] Tamanho do texto:', text?.length || 0, 'caracteres');
      console.log('🎤 [WebSpeech] Stack trace:', new Error().stack);
      
      // Verificar estado do synthesis
      console.log('🔊 [WebSpeech] Estado do synthesis:');
      console.log('🔊 [WebSpeech] - this.synthesis existe:', !!this.synthesis);
      console.log('🔊 [WebSpeech] - window.speechSynthesis existe:', !!window.speechSynthesis);
      console.log('🔊 [WebSpeech] - speechSynthesis.speaking:', window.speechSynthesis?.speaking || false);
      console.log('🔊 [WebSpeech] - speechSynthesis.pending:', window.speechSynthesis?.pending || false);
      console.log('🔊 [WebSpeech] - speechSynthesis.paused:', window.speechSynthesis?.paused || false);
      
      // Verificar estado do AudioContext
      if (this.audioContext) {
        console.log('🎵 [WebSpeech] Estado do AudioContext:');
        console.log('🎵 [WebSpeech] - state:', this.audioContext.state);
        console.log('🎵 [WebSpeech] - currentTime:', this.audioContext.currentTime);
        console.log('🎵 [WebSpeech] - sampleRate:', this.audioContext.sampleRate);
      } else {
        console.log('🎵 [WebSpeech] AudioContext não inicializado');
      }
      
      // Verificar dispositivo
      const userAgent = navigator.userAgent;
      const isAndroid = /Android/i.test(userAgent);
      const isMobile = /Mobile|Android|iPhone|iPad/i.test(userAgent);
      console.log('📱 [WebSpeech] Informações do dispositivo:');
      console.log('📱 [WebSpeech] - User Agent:', userAgent);
      console.log('📱 [WebSpeech] - É Android:', isAndroid);
      console.log('📱 [WebSpeech] - É Mobile:', isMobile);
      
      // Verificar vozes disponíveis
      const voices = speechSynthesis.getVoices();
      console.log('🗣️ [WebSpeech] Vozes disponíveis:', voices.length);
      console.log('🗣️ [WebSpeech] Voz preferida:', this.preferredVoice?.name || 'Nenhuma');
      
      if (!this.synthesis) {
        console.error('❌ WebSpeechManager.speak() - Synthesis não inicializado');
        throw new Error('Speech synthesis não está disponível');
      }

      if (!text || text.trim() === '') {
        console.warn('⚠️ WebSpeechManager.speak() - Texto vazio');
        return;
      }

      // Usar variáveis já declaradas acima
      // userAgent e isAndroid já foram declarados anteriormente

      console.log('🎵 [WebSpeech] ========== INICIANDO SÍNTESE COM CHUNKING ==========');
      console.log('🎵 [WebSpeech] Timestamp:', new Date().toISOString());
      console.log('🎵 [WebSpeech] Texto completo:', text.length, 'caracteres');
      console.log('🎵 [WebSpeech] É Android?', isAndroid);
      console.log('🎵 [WebSpeech] User Agent:', navigator.userAgent);

      // 🚨 NOVA VERIFICAÇÃO: Garantir que AudioContext esteja ativo
      console.log('🎵 [WebSpeech] Verificando estado do AudioContext...');
      await this.ensureAudioContextResumed();

      // 🚨 LOGS DETALHADOS DO SPEECHSYNTHESIS
      console.log('🔊 [WebSpeech] ========== ESTADO DO SPEECHSYNTHESIS ==========');
      console.log('🔊 [WebSpeech] speechSynthesis disponível:', !!window.speechSynthesis);
      console.log('🔊 [WebSpeech] speechSynthesis.speaking:', window.speechSynthesis?.speaking || false);
      console.log('🔊 [WebSpeech] speechSynthesis.pending:', window.speechSynthesis?.pending || false);
      console.log('🔊 [WebSpeech] speechSynthesis.paused:', window.speechSynthesis?.paused || false);
      
      if (window.speechSynthesis) {
        const voices = window.speechSynthesis.getVoices();
        console.log('🔊 [WebSpeech] Vozes disponíveis:', voices.length);
        console.log('🔊 [WebSpeech] Primeira voz:', voices[0] ? {
          name: voices[0].name,
          lang: voices[0].lang,
          localService: voices[0].localService,
          default: voices[0].default
        } : 'Nenhuma');
        
        // Verificar se há vozes em português
        const ptVoices = voices.filter(voice => voice.lang.startsWith('pt'));
        console.log('🔊 [WebSpeech] Vozes em português:', ptVoices.length);
        if (ptVoices.length > 0) {
          console.log('🔊 [WebSpeech] Primeira voz PT:', {
            name: ptVoices[0].name,
            lang: ptVoices[0].lang,
            localService: ptVoices[0].localService
          });
        }
      }
      console.log('🔊 [WebSpeech] ========== FIM ESTADO SPEECHSYNTHESIS ==========');

      // Parar reconhecimento se estiver ativo
      if (this.isListening) {
        console.log('🎤 [WebSpeech] Parando reconhecimento antes da síntese...');
        this.wasListeningBeforeSpeech = true;
        this.stopListening();
      }

      // Parar qualquer síntese em andamento
      if (this.isSpeaking || this.isProcessingChunks) {
        console.log('🛑 [WebSpeech] Parando síntese anterior...');
        this.stopSpeaking();
        // Aguardar um pouco para garantir que parou
        await new Promise(resolve => setTimeout(resolve, 200));
      }

      this.isSpeaking = true;

      // 🚨 SOLUÇÃO DEFINITIVA: CHUNKING INTELIGENTE 🚨
      // Baseado na pesquisa: textos longos causam timeout de 15s no Chrome Android
      // Solução: dividir em chunks menores (máximo 150 caracteres)
      const maxChunkSize = isAndroid ? 120 : 150; // Chunks menores para Android
      this.chunkQueue = this.createTextChunks(text, maxChunkSize);

      console.log('🧩 [WebSpeech] Sistema de chunking ativado');
      console.log('🧩 [WebSpeech] Chunks criados:', this.chunkQueue.length);
      console.log('🧩 [WebSpeech] Tamanho máximo por chunk:', maxChunkSize);

      // Processar chunks sequencialmente
      await this.processChunkQueue();

      // Reiniciar reconhecimento se estava ativo antes da síntese
      if (this.wasListeningBeforeSpeech) {
        console.log('🎤 [WebSpeech] ========== REINICIANDO RECONHECIMENTO ==========');
        this.wasListeningBeforeSpeech = false;
        setTimeout(() => {
          this.startListening().catch(error => {
            console.error('❌ [WebSpeech] Erro ao reiniciar reconhecimento:', error);
          });
        }, 500); // Delay maior para garantir que todos os chunks terminaram
      }

    } catch (error) {
      console.error('❌ WebSpeechManager.speak() - Erro geral:', error);
      this.isSpeaking = false;
      this.isProcessingChunks = false;
      this.chunkQueue = [];
      throw error;
    }
  }

  /**
   * Para a síntese de voz
   */
  public stopSpeaking(): void {
    if (this.synthesis && (this.isSpeaking || this.isProcessingChunks)) {
      this.synthesis.cancel();
      this.isSpeaking = false;
      this.isProcessingChunks = false;
      this.chunkQueue = [];
      this.currentUtterance = null;
    }
  }

  /**
   * Registra event listeners
   */
  public on(events: Partial<WebSpeechEvents>): void {
    this.events = { ...this.events, ...events };
  }

  /**
   * Remove todos os event listeners
   */
  public off(): void {
    this.events = {};
  }

  /**
   * Verifica se está ouvindo
   */
  public get listening(): boolean {
    return this.isListening;
  }

  /**
   * Verifica se está falando
   */
  public get speaking(): boolean {
    return this.isSpeaking;
  }

  /**
   * Obtém vozes disponíveis
   */
  public getAvailableVoices(): SpeechSynthesisVoice[] {
    return this.availableVoices;
  }

  /**
   * Define voz preferida
   */
  public setPreferredVoice(voiceName: string): void {
    const voice = this.availableVoices.find(v => v.name === voiceName);
    if (voice) {
      this.preferredVoice = voice;
      console.log('🔊 Voz alterada para:', voice.name);
    }
  }

  /**
   * Atualiza configuração
   */
  public updateConfig(config: Partial<WebSpeechConfig>): void {
    this.config = { ...this.config, ...config };
    
    // Reconfigurar recognition se necessário
    if (this.recognition && config.recognition) {
      Object.assign(this.recognition, config.recognition);
    }
  }

  /**
   * Limpa recursos
   */
  public destroy(): void {
    this.stopListening();
    this.stopSpeaking();
    this.off();
    
    this.recognition = null;
    this.synthesis = null;
    this.currentUtterance = null;
    this.preferredVoice = null;
    this.availableVoices = [];
  }

  /**
   * Verifica se Web Speech API está disponível
   */
  public static isSupported(): boolean {
    const hasRecognition = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
    const hasSynthesis = !!window.speechSynthesis;
    const isAndroid = /Android/i.test(navigator.userAgent);
    const isChrome = /Chrome/i.test(navigator.userAgent);
    const isFirefox = /Firefox/i.test(navigator.userAgent);
    const isEdge = /Edge/i.test(navigator.userAgent);
    const isHTTPS = window.location.protocol === 'https:';
    
    console.log('🔍 [WebSpeech] Verificação de suporte detalhada:', {
      hasRecognition,
      hasSynthesis,
      isAndroid,
      isChrome,
      isFirefox,
      isEdge,
      isHTTPS,
      userAgent: navigator.userAgent.substring(0, 100),
      location: window.location.href
    });

    // CORREÇÃO: Se ambas as APIs estão disponíveis, sempre retornar true
    if (hasRecognition && hasSynthesis) {
      console.log('✅ [WebSpeech] Ambas APIs disponíveis - SUPORTADO');
      return true;
    }

    // Para Android, ser mais permissivo mesmo com suporte parcial
    if (isAndroid && (hasRecognition || hasSynthesis)) {
      console.log('✅ [Android] Suporte parcial detectado - Ativando modo compatibilidade');
      return true;
    }

    console.log('❌ [WebSpeech] APIs não disponíveis');
    return false;
  }

  /**
   * 🚨 NOVA FUNÇÃO: Verifica e resume AudioContext se necessário
   */
  private async ensureAudioContextResumed(): Promise<void> {
    const timestamp = new Date().toISOString();
    const userAgent = navigator.userAgent;
    const isAndroid = /Android/i.test(userAgent);
    const isMobile = /Mobile|Android|iPhone|iPad/i.test(userAgent);
    const isHTTPS = window.location.protocol === 'https:';
    
    console.log('🎵 [WebSpeech] ========== VERIFICAÇÃO AUDIOCONTEXT ==========');
    console.log('🎵 [WebSpeech] Timestamp:', timestamp);
    console.log('🎵 [WebSpeech] Dispositivo:', { isAndroid, isMobile, isHTTPS });
    console.log('🎵 [WebSpeech] User Agent:', userAgent.substring(0, 100));
    
    try {
      // Criar AudioContext se não existir
      if (!this.audioContext) {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        if (AudioContextClass) {
          console.log('🎵 [WebSpeech] Criando novo AudioContext...');
          this.audioContext = new AudioContextClass();
          console.log('✅ [WebSpeech] AudioContext criado com sucesso');
          console.log('🎵 [WebSpeech] AudioContext properties:', {
            sampleRate: this.audioContext.sampleRate,
            currentTime: this.audioContext.currentTime,
            destination: !!this.audioContext.destination
          });
        } else {
          console.warn('⚠️ [WebSpeech] AudioContext não suportado neste navegador');
          console.warn('⚠️ [WebSpeech] window.AudioContext:', !!window.AudioContext);
          console.warn('⚠️ [WebSpeech] window.webkitAudioContext:', !!(window as any).webkitAudioContext);
          return;
        }
      }

      // Verificar estado detalhado do AudioContext
      const contextState = this.audioContext.state;
      const contextTime = this.audioContext.currentTime;
      const contextSampleRate = this.audioContext.sampleRate;
      
      console.log('🔍 [WebSpeech] Estado atual do AudioContext:', {
        state: contextState,
        currentTime: contextTime,
        sampleRate: contextSampleRate,
        baseLatency: (this.audioContext as any).baseLatency || 'N/A',
        outputLatency: (this.audioContext as any).outputLatency || 'N/A'
      });
      
      if (contextState === 'suspended') {
        console.log('🔄 [WebSpeech] AudioContext SUSPENSO - Comum em dispositivos móveis!');
        console.log('🔄 [WebSpeech] Tentando resumir AudioContext...');
        
        const resumeStartTime = Date.now();
        await this.audioContext.resume();
        const resumeEndTime = Date.now();
        const resumeDuration = resumeEndTime - resumeStartTime;
        
        console.log('✅ [WebSpeech] AudioContext resumido com sucesso!');
        console.log('✅ [WebSpeech] Tempo para resumir:', resumeDuration + 'ms');
        console.log('✅ [WebSpeech] Novo estado:', this.audioContext.state);
        console.log('✅ [WebSpeech] Novo currentTime:', this.audioContext.currentTime);
        
        if (isAndroid || isMobile) {
          console.log('📱 [WebSpeech] Dispositivo móvel: AudioContext resumido - áudio deve funcionar agora');
        }
      } else if (contextState === 'running') {
        console.log('✅ [WebSpeech] AudioContext já está RODANDO - áudio deve funcionar');
        console.log('✅ [WebSpeech] CurrentTime:', contextTime);
      } else if (contextState === 'closed') {
        console.error('❌ [WebSpeech] AudioContext está FECHADO - isso pode causar problemas');
        console.error('❌ [WebSpeech] Tentando criar novo AudioContext...');
        this.audioContext = null; // Forçar recriação na próxima chamada
      } else {
        console.warn('⚠️ [WebSpeech] Estado desconhecido do AudioContext:', contextState);
      }
      
      // Log adicional para dispositivos móveis
      if (isAndroid || isMobile) {
        console.log('📱 [WebSpeech] DISPOSITIVO MÓVEL - Verificações adicionais:');
        console.log('📱 [WebSpeech] - HTTPS:', isHTTPS);
        console.log('📱 [WebSpeech] - speechSynthesis disponível:', !!window.speechSynthesis);
        console.log('📱 [WebSpeech] - speechSynthesis.speaking:', window.speechSynthesis?.speaking || false);
        console.log('📱 [WebSpeech] - speechSynthesis.pending:', window.speechSynthesis?.pending || false);
        console.log('📱 [WebSpeech] - speechSynthesis.paused:', window.speechSynthesis?.paused || false);
      }
      
    } catch (error) {
      console.error('❌ [WebSpeech] ERRO ao gerenciar AudioContext:', error);
      console.error('❌ [WebSpeech] Tipo do erro:', typeof error);
      console.error('❌ [WebSpeech] Stack do erro:', error instanceof Error ? error.stack : 'N/A');
      
      if (isAndroid || isMobile) {
        console.error('📱 [WebSpeech] ERRO EM DISPOSITIVO MÓVEL - isso pode afetar a reprodução de áudio');
        console.error('📱 [WebSpeech] Sugestão: Verifique se o usuário interagiu com a página antes da reprodução');
      }
      
      // Não falhar por causa do AudioContext, continuar com speechSynthesis
      console.log('🔄 [WebSpeech] Continuando sem AudioContext - usando apenas speechSynthesis');
    }
    
    console.log('🎵 [WebSpeech] ========== FIM VERIFICAÇÃO AUDIOCONTEXT ==========');
  }
}

export default WebSpeechManager;