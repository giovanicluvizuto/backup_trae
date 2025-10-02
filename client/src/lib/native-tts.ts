/**
 * TTS Nativo de Custo Zero usando Web Speech Synthesis
 * Otimizado para TinyLlamaClient e compatibilidade mobile
 * Implementação baseada no pseudocódigo fornecido pelo usuário
 */

export interface TTSConfig {
  lang?: string;
  rate?: number;
  pitch?: number;
  volume?: number;
  voiceName?: string;
}

export interface TTSVoice {
  name: string;
  lang: string;
  localService: boolean;
  default: boolean;
}

export class NativeTTS {
  private synthesis: SpeechSynthesis;
  private config: Required<TTSConfig>;
  private isSupported: boolean;
  private availableVoices: TTSVoice[] = [];
  private currentUtterance: SpeechSynthesisUtterance | null = null;
  private voicesLoaded: boolean = false;

  constructor(config: TTSConfig = {}) {
    this.isSupported = 'speechSynthesis' in window;
    this.synthesis = window.speechSynthesis;
    
    this.config = {
      lang: config.lang || 'pt-BR',
      rate: config.rate || 0.9,
      pitch: config.pitch || 1.0,
      volume: config.volume || 1.0,
      voiceName: config.voiceName || ''
    };

    console.log('🗣️ [NativeTTS] ========== INICIALIZANDO TTS NATIVO ==========');
    console.log('🗣️ [NativeTTS] Suporte speechSynthesis:', this.isSupported);
    console.log('🗣️ [NativeTTS] Configuração inicial:', this.config);
    console.log('🗣️ [NativeTTS] User Agent:', navigator.userAgent);
    console.log('🗣️ [NativeTTS] Plataforma:', navigator.platform);

    if (this.isSupported) {
      // **CRÍTICO:** Aguardar carregamento das vozes (obrigatório no Chrome/Android)
      this.loadVoices();
      this.synthesis.onvoiceschanged = () => {
        console.log('🗣️ [NativeTTS] Evento voiceschanged disparado');
        this.loadVoices();
      };
      
      // **DIAGNÓSTICO CRÍTICO:** Estado inicial do speechSynthesis
      this.logSynthesisState('INICIALIZAÇÃO');
    }
  }

  /**
   * Método de diagnóstico crítico para debug remoto
   */
  private logSynthesisState(momento: string): void {
    console.log(`🚨 [NativeTTS] ========== ESTADO ${momento} ==========`);
    console.log('🚨 [NativeTTS] speechSynthesis.speaking:', this.synthesis.speaking);
    console.log('🚨 [NativeTTS] speechSynthesis.pending:', this.synthesis.pending);
    console.log('🚨 [NativeTTS] speechSynthesis.paused:', this.synthesis.paused);
    console.log('🚨 [NativeTTS] Vozes carregadas:', this.voicesLoaded);
    console.log('🚨 [NativeTTS] Total de vozes:', this.availableVoices.length);
    console.log('🚨 [NativeTTS] Vozes pt/pt-BR:', this.availableVoices.filter(v => v.lang.includes('pt')).length);
    console.log('🚨 [NativeTTS] Timestamp:', new Date().toISOString());
  }

  /**
   * Carrega e filtra vozes disponíveis
   */
  private loadVoices(): void {
    const voices = this.synthesis.getVoices();
    
    console.log('🗣️ [NativeTTS] ========== CARREGANDO VOZES ==========');
    console.log('🗣️ [NativeTTS] Vozes retornadas pelo getVoices():', voices.length);
    
    if (voices.length === 0) {
      console.warn('⚠️ [NativeTTS] getVoices() retornou array vazio - aguardando voiceschanged');
      this.voicesLoaded = false;
      return;
    }

    this.availableVoices = voices.map(voice => ({
      name: voice.name,
      lang: voice.lang,
      localService: voice.localService,
      default: voice.default
    }));

    this.voicesLoaded = true;
    
    console.log('✅ [NativeTTS] Vozes carregadas com sucesso:', this.availableVoices.length);
    console.log('🗣️ [NativeTTS] Vozes em português:', 
      this.availableVoices.filter(v => v.lang.includes('pt')).length);
    
    // Log detalhado das vozes em português para debug
    const vozesPortugues = this.availableVoices.filter(v => v.lang.includes('pt'));
    if (vozesPortugues.length > 0) {
      console.log('🗣️ [NativeTTS] Vozes pt disponíveis:', 
        vozesPortugues.map(v => `${v.name} (${v.lang})`));
    } else {
      console.warn('⚠️ [NativeTTS] NENHUMA voz em português encontrada - usando voz padrão');
    }
  }

  /**
   * Aguarda o carregamento das vozes (crítico para Chrome/Android)
   */
  private async waitForVoices(maxWait: number = 3000): Promise<void> {
    if (this.voicesLoaded) {
      console.log('✅ [NativeTTS] Vozes já carregadas');
      return;
    }

    console.log('⏳ [NativeTTS] Aguardando carregamento das vozes...');
    
    return new Promise((resolve) => {
      const startTime = Date.now();
      
      const checkVoices = () => {
        if (this.voicesLoaded || (Date.now() - startTime) > maxWait) {
          if (this.voicesLoaded) {
            console.log('✅ [NativeTTS] Vozes carregadas após aguardar');
          } else {
            console.warn('⚠️ [NativeTTS] Timeout aguardando vozes - prosseguindo com voz padrão');
          }
          resolve();
        } else {
          setTimeout(checkVoices, 100);
        }
      };
      
      checkVoices();
    });
  }

  /**
   * Função principal para falar texto (conforme pseudocódigo do usuário)
   */
  public async falarTexto(textoDaResposta: string, onEndCallback?: () => void): Promise<void> {
    console.log('🗣️ [NativeTTS] ========== INICIANDO SÍNTESE ==========');
    console.log('🗣️ [NativeTTS] Texto:', textoDaResposta);
    console.log('🗣️ [NativeTTS] Comprimento:', textoDaResposta.length);

    if (!this.isSupported) {
      console.warn('⚠️ [NativeTTS] API de Síntese de Voz (TTS) não suportada neste navegador.');
      throw new Error('TTS não suportado');
    }

    // **DIAGNÓSTICO CRÍTICO:** Estado antes de qualquer ação
    this.logSynthesisState('ANTES DA SÍNTESE');

    // **CRÍTICO:** Aguardar carregamento das vozes (obrigatório no Chrome/Android)
    await this.waitForVoices();

    // **CRUCIAL:** Parar qualquer síntese em andamento
    if (this.synthesis.speaking) {
      console.log('🗣️ [NativeTTS] Cancelando síntese anterior');
      this.synthesis.cancel();
      // Aguardar um pouco para garantir que cancelou
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    // **CRUCIAL:** Retomar contexto de áudio se estiver suspenso
    if (this.synthesis.paused) {
      console.log('🗣️ [NativeTTS] ⚠️ CRÍTICO: speechSynthesis estava pausado - retomando');
      this.synthesis.resume();
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    return new Promise((resolve, reject) => {
      try {
        const utterance = new SpeechSynthesisUtterance(textoDaResposta);
        
        // Configurar propriedades da síntese
        utterance.lang = this.config.lang;
        utterance.rate = this.config.rate;
        utterance.pitch = this.config.pitch;
        utterance.volume = this.config.volume;

        // **CRÍTICO:** Escolher voz com fallback robusto para dispositivos sem português
        let vozSelecionada = null;
        
        if (this.voicesLoaded && this.availableVoices.length > 0) {
          // Tentar encontrar voz em português
          const vozesPortugues = this.availableVoices.filter(v => v.lang.includes('pt'));
          
          if (vozesPortugues.length > 0) {
            // Preferir pt-BR, depois pt, depois qualquer pt-*
            vozSelecionada = vozesPortugues.find(v => v.lang === 'pt-BR') ||
                           vozesPortugues.find(v => v.lang === 'pt') ||
                           vozesPortugues[0];
            
            console.log('✅ [NativeTTS] Voz em português selecionada:', vozSelecionada.name, `(${vozSelecionada.lang})`);
          } else {
            console.warn('⚠️ [NativeTTS] Nenhuma voz em português - usando voz padrão do sistema');
          }
        } else {
          console.warn('⚠️ [NativeTTS] Vozes não carregadas - usando voz padrão do sistema');
        }

        // Aplicar voz selecionada (se encontrada)
        if (vozSelecionada) {
          const nativeVoice = this.synthesis.getVoices().find(v => v.name === vozSelecionada.name);
          if (nativeVoice) {
            utterance.voice = nativeVoice;
            console.log('✅ [NativeTTS] Voz aplicada com sucesso:', nativeVoice.name);
          }
        }

        // **DIAGNÓSTICO CRÍTICO:** Estado antes de configurar eventos
        this.logSynthesisState('ANTES DE CONFIGURAR EVENTOS');

        // Configurar eventos com logs críticos para debug remoto
        utterance.onstart = () => {
          console.log('🎉 [NativeTTS] ========== SÍNTESE INICIADA ==========');
          console.log('🎉 [NativeTTS] Timestamp:', new Date().toISOString());
          this.currentUtterance = utterance;
          this.logSynthesisState('SÍNTESE INICIADA');
        };

        utterance.onend = () => {
          console.log('✅ [NativeTTS] ========== SÍNTESE CONCLUÍDA ==========');
          console.log('✅ [NativeTTS] Timestamp:', new Date().toISOString());
          this.currentUtterance = null;
          this.logSynthesisState('SÍNTESE CONCLUÍDA');
          
          // Chamar callback de conclusão se fornecido
          if (onEndCallback) {
            console.log('🔄 [NativeTTS] Chamando callback de conclusão');
            onEndCallback();
          }
          
          resolve();
        };

        utterance.onerror = (event) => {
          console.error('❌ [NativeTTS] ========== ERRO NA SÍNTESE ==========');
          console.error('❌ [NativeTTS] Erro:', event.error);
          console.error('❌ [NativeTTS] Tipo:', event.type);
          console.error('❌ [NativeTTS] Posição do caractere:', event.charIndex);
          console.error('❌ [NativeTTS] Tempo decorrido:', event.elapsedTime);
          console.error('❌ [NativeTTS] Timestamp:', new Date().toISOString());
          
          this.logSynthesisState('ERRO NA SÍNTESE');
          this.currentUtterance = null;
          
          // Chamar callback de conclusão mesmo em caso de erro
          if (onEndCallback) {
            console.log('🔄 [NativeTTS] Chamando callback de conclusão (erro)');
            onEndCallback();
          }
          
          // Erros comuns e suas soluções
          let errorMessage = `TTS Error: ${event.error}`;
          if (event.error === 'network') {
            errorMessage += ' - Problema de rede ou voz não disponível offline';
          } else if (event.error === 'synthesis-failed') {
            errorMessage += ' - Falha na síntese, possivelmente voz incompatível';
          } else if (event.error === 'audio-busy') {
            errorMessage += ' - Sistema de áudio ocupado';
          }
          
          reject(new Error(errorMessage));
        };

        utterance.onpause = () => {
          console.log('⏸️ [NativeTTS] Síntese pausada');
          this.logSynthesisState('SÍNTESE PAUSADA');
        };

        utterance.onresume = () => {
          console.log('▶️ [NativeTTS] Síntese retomada');
          this.logSynthesisState('SÍNTESE RETOMADA');
        };

        // **DIAGNÓSTICO CRÍTICO:** Estado final antes de chamar speak()
        this.logSynthesisState('ANTES DE CHAMAR SPEAK()');
        
        // Iniciar síntese
        console.log('🚀 [NativeTTS] ========== CHAMANDO SPEECHSYNTHESIS.SPEAK() ==========');
        console.log('🚀 [NativeTTS] Texto:', textoDaResposta.substring(0, 50) + '...');
        console.log('🚀 [NativeTTS] Configuração final:', {
          lang: utterance.lang,
          rate: utterance.rate,
          pitch: utterance.pitch,
          volume: utterance.volume,
          voice: utterance.voice?.name || 'padrão'
        });
        
        this.synthesis.speak(utterance);
        
        // **DIAGNÓSTICO CRÍTICO:** Estado imediatamente após speak()
        setTimeout(() => {
          this.logSynthesisState('IMEDIATAMENTE APÓS SPEAK()');
        }, 50);

      } catch (error) {
        console.error('❌ [NativeTTS] Erro ao configurar síntese:', error);
        reject(error);
      }
    });
  }

  /**
   * Para a síntese atual
   */
  public stop(): void {
    if (this.synthesis.speaking) {
      console.log('🛑 [NativeTTS] Parando síntese');
      this.synthesis.cancel();
    }
    this.currentUtterance = null;
  }

  /**
   * Pausa a síntese atual
   */
  public pause(): void {
    if (this.synthesis.speaking && !this.synthesis.paused) {
      console.log('⏸️ [NativeTTS] Pausando síntese');
      this.synthesis.pause();
    }
  }

  /**
   * Retoma a síntese pausada
   */
  public resume(): void {
    if (this.synthesis.paused) {
      console.log('▶️ [NativeTTS] Retomando síntese');
      this.synthesis.resume();
    }
  }

  /**
   * Verifica se está falando
   */
  public isSpeaking(): boolean {
    return this.synthesis.speaking;
  }

  /**
   * Verifica se está pausado
   */
  public isPaused(): boolean {
    return this.synthesis.paused;
  }

  /**
   * Obtém vozes disponíveis
   */
  public getVoices(): TTSVoice[] {
    return this.availableVoices;
  }

  /**
   * Verifica suporte do navegador
   */
  public isSupportedByBrowser(): boolean {
    return this.isSupported;
  }

  /**
   * Atualiza configuração
   */
  public updateConfig(newConfig: Partial<TTSConfig>): void {
    this.config = { ...this.config, ...newConfig };
    console.log('🗣️ [NativeTTS] Configuração atualizada:', this.config);
  }

  /**
   * Obtém estatísticas do TTS
   */
  public getStats() {
    return {
      isSupported: this.isSupported,
      isSpeaking: this.synthesis.speaking,
      isPaused: this.synthesis.paused,
      isPending: this.synthesis.pending,
      availableVoices: this.availableVoices.length,
      config: this.config
    };
  }
}

// Instância singleton para uso global
export const nativeTTS = new NativeTTS();

// Função de conveniência conforme pseudocódigo do usuário
export const falarTexto = (textoDaResposta: string, onEndCallback?: () => void): Promise<void> => {
  return nativeTTS.falarTexto(textoDaResposta, onEndCallback);
};