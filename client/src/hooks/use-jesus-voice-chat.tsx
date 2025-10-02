import { useState, useEffect, useRef, useCallback } from 'react';
import { useSimpleWebSocket } from './use-simple-websocket';

interface VoiceChatConfig {
  language?: string;
  voiceGender?: 'male' | 'female';
  autoStart?: boolean;
  jesusPersona?: string;
}

interface VoiceChatState {
  isConnected: boolean;
  isInitializing: boolean;
  isListening: boolean;
  isSpeaking: boolean;
  userTranscript: string;
  jesusTranscript: string;
  error: string | null;
  isSupported: boolean;
  isMuted: boolean;
  fallbackMode: boolean; // Modo de fallback para navegadores não suportados
}

export function useJesusVoiceChat(config: VoiceChatConfig = {}) {
  const {
    language = 'pt-BR',
    voiceGender = 'male',
    autoStart = false,
    jesusPersona = 'Jesus Cristo'
  } = config;

  // WebSocket connection to backend
  const { sendMessage, messages, isConnected: wsConnected } = useSimpleWebSocket(1); // Using chatId = 1

  // Voice recognition state
  const [state, setState] = useState<VoiceChatState>({
    isConnected: false,
    isInitializing: false,
    isListening: false,
    isSpeaking: false,
    userTranscript: '',
    jesusTranscript: '',
    error: null,
    isSupported: false,
    isMuted: false,
    fallbackMode: false
  });

  // Refs for speech recognition and synthesis
  const recognitionRef = useRef<SpeechRecognition | null>(null);
  const synthRef = useRef<SpeechSynthesis | null>(null);
  const isInitializedRef = useRef(false);

  // Check browser support
  const checkSupport = useCallback(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const speechSynthesis = window.speechSynthesis;
    const isAndroid = /Android/i.test(navigator.userAgent);
    const isHTTPS = window.location.protocol === 'https:';
    
    const hasRecognition = !!SpeechRecognition;
    const hasSynthesis = !!speechSynthesis;
    
    console.log('🎤 [VoiceChat] Verificação detalhada de suporte:', { 
      hasRecognition,
      hasSynthesis,
      isAndroid,
      isHTTPS,
      userAgent: navigator.userAgent.substring(0, 100)
    });
    
    // CORREÇÃO: Se ambas as APIs estão disponíveis, sempre retornar true
    if (hasRecognition && hasSynthesis) {
      console.log('✅ [VoiceChat] Ambas APIs disponíveis - SUPORTADO');
      return true;
    }
    
    // Para Android, ser mais tolerante mesmo com suporte parcial
    if (isAndroid && (hasRecognition || hasSynthesis)) {
      console.log('✅ [VoiceChat Android] Suporte parcial detectado - ATIVANDO');
      return true;
    }
    
    console.log('❌ [VoiceChat] APIs não disponíveis');
    return false;
  }, []);

  // Initialize speech recognition
  const initializeSpeechRecognition = useCallback(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    
    if (!SpeechRecognition) {
      console.error('❌ [VoiceChat] SpeechRecognition não suportado');
      return null;
    }

    const recognition = new SpeechRecognition();
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.lang = language;

    recognition.onstart = () => {
      console.log('🎤 [VoiceChat] Reconhecimento iniciado');
      setState(prev => ({ ...prev, isListening: true, error: null }));
    };

    recognition.onresult = (event) => {
      let finalTranscript = '';
      
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) {
          finalTranscript += transcript;
        }
      }

      if (finalTranscript.trim()) {
        console.log('🎤 [VoiceChat] Transcrição final:', finalTranscript);
        setState(prev => ({ ...prev, userTranscript: finalTranscript }));
        
        // Send to backend via WebSocket
        sendMessage(finalTranscript.trim());
      }
    };

    recognition.onerror = (event) => {
      console.error('❌ [VoiceChat] Erro no reconhecimento:', event.error);
      setState(prev => ({ 
        ...prev, 
        error: `Erro no reconhecimento: ${event.error}`,
        isListening: false 
      }));
    };

    recognition.onend = () => {
      console.log('🎤 [VoiceChat] Reconhecimento finalizado');
      setState(prev => ({ ...prev, isListening: false }));
    };

    return recognition;
  }, [language, sendMessage]);

  // Initialize speech synthesis
  const initializeSpeechSynthesis = useCallback(() => {
    if (!window.speechSynthesis) {
      console.error('❌ [VoiceChat] SpeechSynthesis não suportado');
      return null;
    }

    return window.speechSynthesis;
  }, []);

  // Speak Jesus response
  const speakJesusResponse = useCallback((text: string) => {
    if (!synthRef.current || state.isMuted) {
      console.log('🔇 [VoiceChat] Síntese desabilitada ou mutada');
      return;
    }

    // Cancel any ongoing speech
    synthRef.current.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = language;
    utterance.rate = 0.9;
    utterance.pitch = 1.0;

    // Try to find a male voice if specified
    const voices = synthRef.current.getVoices();
    if (voiceGender === 'male') {
      const maleVoice = voices.find(voice => 
        voice.lang.startsWith(language.split('-')[0]) && 
        (voice.name.toLowerCase().includes('male') || voice.name.toLowerCase().includes('masculin'))
      );
      if (maleVoice) {
        utterance.voice = maleVoice;
      }
    }

    utterance.onstart = () => {
      console.log('🗣️ [VoiceChat] Jesus começou a falar');
      setState(prev => ({ ...prev, isSpeaking: true }));
    };

    utterance.onend = () => {
      console.log('🗣️ [VoiceChat] Jesus terminou de falar');
      setState(prev => ({ ...prev, isSpeaking: false }));
    };

    utterance.onerror = (event) => {
      console.error('❌ [VoiceChat] Erro na síntese:', event.error);
      setState(prev => ({ 
        ...prev, 
        error: `Erro na síntese: ${event.error}`,
        isSpeaking: false 
      }));
    };

    console.log('🗣️ [VoiceChat] Falando:', text.substring(0, 50) + '...');
    synthRef.current.speak(utterance);
  }, [language, voiceGender, state.isMuted]);

  // Initialize the voice chat system
  const initialize = useCallback(async () => {
    if (isInitializedRef.current) {
      console.log('⚠️ [VoiceChat] Já inicializado');
      return;
    }

    console.log('🚀 [VoiceChat] Inicializando sistema de voz...');
    setState(prev => ({ ...prev, isInitializing: true }));

    try {
      const isSupported = checkSupport();
      if (!isSupported) {
        console.log('⚠️ [VoiceChat] Web Speech API não suportada, ativando modo de fallback');
        setState(prev => ({ 
          ...prev, 
          isSupported: false,
          fallbackMode: true,
          isConnected: wsConnected, // Conecta via WebSocket mesmo sem voz
          isInitializing: false,
          error: null
        }));
        isInitializedRef.current = true;
        return;
      }

      // Request microphone permission
      await navigator.mediaDevices.getUserMedia({ audio: true });
      console.log('✅ [VoiceChat] Permissão de microfone concedida');

      // Initialize speech recognition
      const recognition = initializeSpeechRecognition();
      if (!recognition) {
        throw new Error('Falha ao inicializar reconhecimento de voz');
      }
      recognitionRef.current = recognition;

      // Initialize speech synthesis
      const synthesis = initializeSpeechSynthesis();
      if (!synthesis) {
        throw new Error('Falha ao inicializar síntese de voz');
      }
      synthRef.current = synthesis;

      setState(prev => ({ 
        ...prev, 
        isSupported: true,
        isConnected: true,
        isInitializing: false,
        error: null
      }));

      isInitializedRef.current = true;
      console.log('✅ [VoiceChat] Sistema inicializado com sucesso');

    } catch (error) {
      console.error('❌ [VoiceChat] Erro na inicialização:', error);
      setState(prev => ({ 
        ...prev, 
        error: error instanceof Error ? error.message : 'Erro desconhecido',
        isInitializing: false,
        isConnected: false
      }));
    }
  }, [checkSupport, initializeSpeechRecognition, initializeSpeechSynthesis]);

  // Start listening
  const startListening = useCallback(() => {
    if (!recognitionRef.current || state.isListening) {
      console.log('⚠️ [VoiceChat] Reconhecimento não disponível ou já ativo');
      return;
    }

    console.log('🎤 [VoiceChat] Iniciando escuta...');
    recognitionRef.current.start();
  }, [state.isListening]);

  // Stop listening
  const stopListening = useCallback(() => {
    if (!recognitionRef.current || !state.isListening) {
      return;
    }

    console.log('🎤 [VoiceChat] Parando escuta...');
    recognitionRef.current.stop();
  }, [state.isListening]);

  // Toggle mute
  const toggleMute = useCallback(() => {
    setState(prev => ({ ...prev, isMuted: !prev.isMuted }));
    
    if (!state.isMuted && synthRef.current) {
      synthRef.current.cancel();
    }
  }, [state.isMuted]);

  // Disconnect
  const disconnect = useCallback(() => {
    console.log('🔌 [VoiceChat] Desconectando...');
    
    if (recognitionRef.current) {
      recognitionRef.current.stop();
      recognitionRef.current = null;
    }
    
    if (synthRef.current) {
      synthRef.current.cancel();
      synthRef.current = null;
    }

    setState({
      isConnected: false,
      isInitializing: false,
      isListening: false,
      isSpeaking: false,
      userTranscript: '',
      jesusTranscript: '',
      error: null,
      isSupported: false,
      isMuted: false,
      fallbackMode: false
    });

    isInitializedRef.current = false;
  }, []);

  // Handle messages from WebSocket
  useEffect(() => {
    const lastMessage = messages[messages.length - 1];
    if (lastMessage && lastMessage.sender === 'ai') {
      console.log('🤖 [VoiceChat] Resposta do Jesus recebida:', lastMessage.content);
      setState(prev => ({ ...prev, jesusTranscript: lastMessage.content }));
      
      // Speak the response
      speakJesusResponse(lastMessage.content);
    }
  }, [messages, speakJesusResponse]);

  // Update connection status based on WebSocket
  useEffect(() => {
    setState(prev => ({ 
      ...prev, 
      isConnected: prev.isSupported && wsConnected 
    }));
  }, [wsConnected]);

  // Send text message (for fallback mode)
  const sendTextMessage = useCallback((text: string) => {
    if (!text.trim()) return;
    
    console.log('📝 [VoiceChat] Enviando mensagem de texto:', text);
    setState(prev => ({ ...prev, userTranscript: text }));
    sendMessage(text.trim());
  }, [sendMessage]);

  // Auto-initialize if enabled
  useEffect(() => {
    if (autoStart && !isInitializedRef.current) {
      initialize();
    }
  }, [autoStart, initialize]);

  return {
    // State
    isConnected: state.fallbackMode ? wsConnected : (state.isConnected && wsConnected),
    isInitializing: state.isInitializing,
    isListening: state.isListening,
    isSpeaking: state.isSpeaking,
    userTranscript: state.userTranscript,
    jesusTranscript: state.jesusTranscript,
    error: state.error,
    isSupported: state.isSupported,
    isMuted: state.isMuted,
    fallbackMode: state.fallbackMode,
    
    // Actions
    initialize,
    disconnect,
    startListening,
    stopListening,
    toggleMute,
    sendTextMessage, // Nova função para modo de fallback
    
    // For compatibility with existing code
    handleUserSpeech: (text: string) => sendMessage(text)
  };
}