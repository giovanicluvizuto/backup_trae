import { useState, useEffect, useRef, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";

interface NativeSpeechOptions {
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (error: string) => void;
}

export function useNativeSpeech() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [availableVoices, setAvailableVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoice, setSelectedVoice] = useState<SpeechSynthesisVoice | null>(null);
  const [isMobile, setIsMobile] = useState(false);
  
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);
  const initializationTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const { toast } = useToast();

  // 📱 Detectar se é mobile
  useEffect(() => {
    const checkMobile = () => {
      const isMobileDevice = /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
      setIsMobile(isMobileDevice);
      
      if (isMobileDevice) {
        console.log('📱 MOBILE DETECTED: Usando configuração otimizada para dispositivos móveis');
      }
    };
    
    checkMobile();
  }, []);

  // 🔧 Inicializar Web Speech API de forma robusta
  const initializeSpeechSynthesis = useCallback(() => {
    console.log('🎤 Inicializando Web Speech API...');

    // Verificação básica de suporte
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      console.error('❌ Web Speech API não suportado neste navegador');
      toast({
        title: "❌ Não Suportado",
        description: "Seu navegador não suporta síntese de voz. Use Chrome ou Firefox atualizado.",
        variant: "destructive",
      });
      return false;
    }

    const speechSynth = window.speechSynthesis;
    
    // 🚀 Forçar carregamento das vozes - CRÍTICO para mobile
    const loadVoices = () => {
      console.log('🔄 Carregando vozes nativas do sistema...');
      
      const voices = speechSynth.getVoices();
      console.log(`📋 ${voices.length} vozes detectadas no sistema`);
      
      if (voices.length === 0) {
        console.log('⏳ Aguardando vozes carregarem...');
        return false;
      }

      // 🇧🇷 Filtrar vozes portuguesas
      const portugueseVoices = voices.filter(voice => 
        voice.lang.toLowerCase().includes('pt') || 
        voice.lang.toLowerCase().includes('br') ||
        voice.name.toLowerCase().includes('portug') ||
        voice.name.toLowerCase().includes('brasil')
      );

      console.log(`🇧🇷 Vozes portuguesas encontradas: ${portugueseVoices.length}`);
      
      if (portugueseVoices.length > 0) {
        setAvailableVoices(portugueseVoices);
        
        // Escolher melhor voz para o dispositivo
        let bestVoice = portugueseVoices[0];
        
        if (isMobile) {
          // 📱 Priorizar vozes Android nativas
          const androidVoice = portugueseVoices.find(voice => 
            voice.name.toLowerCase().includes('android') ||
            voice.name.toLowerCase().includes('google') ||
            voice.localService === true
          );
          if (androidVoice) bestVoice = androidVoice;
        } else {
          // 💻 Priorizar vozes desktop de qualidade
          const qualityVoice = portugueseVoices.find(voice =>
            voice.name.toLowerCase().includes('neural') ||
            voice.name.toLowerCase().includes('premium') ||
            voice.name.toLowerCase().includes('enhanced')
          );
          if (qualityVoice) bestVoice = qualityVoice;
        }
        
        setSelectedVoice(bestVoice);
        console.log(`🎯 Voz selecionada: ${bestVoice.name} (${bestVoice.lang})`);
        
        setIsInitialized(true);
        
        toast({
          title: "✅ Voz Ativada!",
          description: `Sistema de voz pronto: ${bestVoice.name}`,
        });
        
        return true;
      } else {
        // Usar todas as vozes como fallback se não encontrar português
        console.log('⚠️ Nenhuma voz portuguesa encontrada, usando vozes padrão do sistema');
        setAvailableVoices(voices);
        
        if (voices.length > 0) {
          setSelectedVoice(voices[0]);
          console.log(`🔄 Usando voz padrão: ${voices[0].name}`);
          setIsInitialized(true);
          return true;
        }
      }
      
      return false;
    };

    // Tentar carregar vozes imediatamente
    if (loadVoices()) {
      return true;
    }

    // 📱 Para mobile - aguardar evento voiceschanged
    console.log('📱 Aguardando carregamento das vozes (modo mobile)...');
    
    const voicesChangedHandler = () => {
      console.log('🔄 Evento voiceschanged disparado');
      if (loadVoices()) {
        speechSynth.removeEventListener('voiceschanged', voicesChangedHandler);
        if (initializationTimeoutRef.current) {
          clearTimeout(initializationTimeoutRef.current);
        }
      }
    };

    speechSynth.addEventListener('voiceschanged', voicesChangedHandler);
    
    // Timeout de segurança
    initializationTimeoutRef.current = setTimeout(() => {
      console.log('⚠️ Timeout de inicialização - forçando carregamento');
      if (loadVoices()) {
        speechSynth.removeEventListener('voiceschanged', voicesChangedHandler);
      } else {
        console.log('❌ Falha ao carregar vozes após timeout');
        setIsInitialized(true); // Permitir usar mesmo sem vozes específicas
      }
    }, 3000);

    return true;
  }, [isMobile, toast]);

  // 🔐 CRITICAL: Unlock speech synthesis with user gesture (Android fix)
  const unlockSpeechWithGesture = useCallback(async (): Promise<boolean> => {
    console.log('🔓 ANDROID FIX: Unlocking speech synthesis with user gesture...');
    
    try {
      // Create silent utterance to "wake up" speechSynthesis
      const testUtterance = new SpeechSynthesisUtterance('');
      testUtterance.volume = 0; // Silent
      
      return new Promise((resolve) => {
        const timeout = setTimeout(() => {
          console.log('⏰ Speech unlock timeout');
          resolve(false);
        }, 2000);
        
        testUtterance.onend = () => {
          clearTimeout(timeout);
          console.log('✅ Speech synthesis unlocked successfully');
          resolve(true);
        };
        
        testUtterance.onerror = (event) => {
          clearTimeout(timeout);
          console.log(`❌ Speech unlock failed: ${event.error}`);
          resolve(false);
        };
        
        // 🚨 SOLUÇÃO BASEADA NA PESQUISA WEB 🚨
        console.log('🔧 [useNativeSpeech] Aplicando speechSynthesis.cancel() antes de speak() - teste');
        window.speechSynthesis.cancel();
        window.speechSynthesis.speak(testUtterance);
      });
      
    } catch (error) {
      console.error('❌ Speech unlock error:', error);
      return false;
    }
  }, []);

  // 🎵 Falar texto usando Web Speech API nativo
  const speak = useCallback(async (text: string, options: NativeSpeechOptions & { requireGesture?: boolean } = {}) => {
    if (!text.trim()) {
      console.warn('⚠️ Texto vazio - não há nada para falar');
      return false;
    }

    if (!isInitialized) {
      console.log('🔧 Sistema não inicializado - tentando inicializar...');
      const initialized = initializeSpeechSynthesis();
      if (!initialized) {
        options.onError?.('Sistema de voz não disponível');
        return false;
      }
      // Aguardar um pouco para inicialização
      await new Promise(resolve => setTimeout(resolve, 500));
    }

    // 🔓 ANDROID CRITICAL: Unlock with gesture if needed
    if (options.requireGesture || (isMobile && !window.speechSynthesis.speaking)) {
      console.log('📱 Mobile detected - unlocking with gesture first...');
      const unlocked = await unlockSpeechWithGesture();
      
      if (!unlocked) {
        console.log('❌ Failed to unlock speech synthesis');
        options.onError?.('not-allowed'); // Specific signal for retry
        return false;
      }
    }

    try {
      console.log(`🎵 Falando: "${text.substring(0, 50)}${text.length > 50 ? '...' : ''}"`);
      
      // Parar qualquer fala anterior
      if (window.speechSynthesis.speaking) {
        console.log('🛑 Parando fala anterior...');
        window.speechSynthesis.cancel();
      }

      setIsPlaying(true);
      options.onStart?.();

      // Criar nova utterance
      const utterance = new SpeechSynthesisUtterance(text);
      utteranceRef.current = utterance;

      // Configurar voz se disponível
      if (selectedVoice) {
        utterance.voice = selectedVoice;
        utterance.lang = selectedVoice.lang;
        console.log(`🎯 Usando voz: ${selectedVoice.name}`);
      } else {
        utterance.lang = 'pt-BR';
        console.log('🔄 Usando voz padrão do sistema');
      }

      // 📱 Configurações otimizadas para mobile
      if (isMobile) {
        utterance.rate = 0.9;    // Mais devagar no mobile
        utterance.pitch = 1.0;   // Pitch neutro
        utterance.volume = 1.0;  // Volume máximo
      } else {
        utterance.rate = 1.0;    // Velocidade normal
        utterance.pitch = 1.0;   // Pitch neutro  
        utterance.volume = 0.9;  // Volume um pouco menor
      }

      // Configurar eventos
      utterance.onstart = () => {
        console.log('▶️ Síntese de voz iniciada');
      };

      utterance.onend = () => {
        console.log('✅ Síntese de voz concluída');
        setIsPlaying(false);
        utteranceRef.current = null;
        options.onEnd?.();
      };

      utterance.onerror = (event) => {
        console.error('❌ Erro na síntese de voz:', event.error);
        setIsPlaying(false);
        utteranceRef.current = null;
        
        const errorMsg = event.error === 'network' 
          ? 'Erro de conexão - tente novamente' 
          : `Erro na síntese de voz: ${event.error}`;
          
        options.onError?.(errorMsg);
        
        toast({
          title: "❌ Erro de Voz",
          description: errorMsg,
          variant: "destructive",
        });
      };

      // 🚨 SOLUÇÃO BASEADA NA PESQUISA WEB 🚨
      // SEMPRE cancelar sínteses anteriores antes de speak() para evitar problemas
      console.log('🔧 [useNativeSpeech] Aplicando speechSynthesis.cancel() antes de speak()');
      window.speechSynthesis.cancel();
      
      // 🚀 Iniciar síntese
      window.speechSynthesis.speak(utterance);
      
      return true;

    } catch (error) {
      console.error('❌ Erro ao iniciar síntese de voz:', error);
      setIsPlaying(false);
      options.onError?.('Falha ao inicializar síntese de voz');
      return false;
    }
  }, [isInitialized, selectedVoice, isMobile, toast, initializeSpeechSynthesis]);

  // 🛑 Parar fala
  const stop = useCallback(() => {
    console.log('🛑 Parando síntese de voz...');
    
    if (window.speechSynthesis.speaking) {
      window.speechSynthesis.cancel();
    }
    
    setIsPlaying(false);
    utteranceRef.current = null;
  }, []);

  // 🔧 Inicialização automática
  useEffect(() => {
    // Aguardar um pouco para o navegador carregar completamente
    const timer = setTimeout(() => {
      initializeSpeechSynthesis();
    }, 1000);

    return () => {
      clearTimeout(timer);
      if (initializationTimeoutRef.current) {
        clearTimeout(initializationTimeoutRef.current);
      }
    };
  }, [initializeSpeechSynthesis]);

  // 🧹 Cleanup
  useEffect(() => {
    return () => {
      stop();
    };
  }, [stop]);

  return {
    // Estados
    isPlaying,
    isInitialized,
    availableVoices,
    selectedVoice,
    isMobile,
    
    // Métodos
    speak,
    stop,
    setSelectedVoice,
    reinitialize: initializeSpeechSynthesis,
    unlockSpeechWithGesture // Export for direct button access
  };
}