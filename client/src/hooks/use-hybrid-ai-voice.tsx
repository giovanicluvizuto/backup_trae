/**
 * Hybrid AI Voice Hook - Sistema híbrido inteligente
 * OpenAI para PC (melhor qualidade) + Local para Android (gratuito)
 * Detecção automática e fallback inteligente
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { deviceDetector, isAndroidDevice, isDesktopDevice, getRecommendedEngine } from '../lib/device-detector';
import { WhisperLocalClient, WhisperResponse } from '../lib/whisper-local-client';
import { EnhancedAIClient, AIResponse } from '../lib/enhanced-ai-client';
import { WebSpeechManager, WebSpeechConfig } from '@/lib/web-speech-manager';
import { androidFixes } from '../lib/android-fixes';

// Importar hook OpenAI existente para PC
// import useOpenAIRealtime from './use-openai-realtime'; // REMOVIDO: OpenAI bloqueado para Android

export interface HybridAIConfig {
  // Configurações gerais
  language: string;
  autoStart: boolean;
  jesusPersona: string;
  
  // Configurações de voz
  speechRate: number;
  speechPitch: number;
  speechVolume: number;
  
  // Configurações de engine
  forceEngine?: 'openai' | 'local' | 'auto';
  fallbackToLocal: boolean;
  fallbackToOpenAI: boolean;
  
  // Configurações de performance
  maxResponseTime: number;
  enableCache: boolean;
  enableOfflineMode: boolean;
}

export interface HybridAIState {
  // Estado da conexão
  isConnected: boolean;
  isInitializing: boolean;
  currentEngine: 'openai' | 'local' | 'hybrid';
  
  // Estado de voz
  isListening: boolean;
  isSpeaking: boolean;
  isMuted: boolean;
  
  // Dados da conversa
  userTranscript: string;
  jesusTranscript: string;
  confidence: number;
  
  // Métricas
  responseTime: number;
  sessionId: string;
  lastActivity: Date | null;
  
  // Informações do dispositivo
  deviceInfo: any;
  engineRecommendation: string;
  
  // Erros
  error: string | null;
}

const DEFAULT_CONFIG: HybridAIConfig = {
  language: 'pt-BR',
  autoStart: true,
  jesusPersona: 'Você é Jesus Cristo, respondendo com amor, sabedoria e compaixão em português brasileiro.',
  speechRate: 1.0,
  speechPitch: 1.0,
  speechVolume: 1.0,
  forceEngine: 'auto',
  fallbackToLocal: true,
  fallbackToOpenAI: false, // BLOQUEADO: Android NUNCA deve usar OpenAI
  maxResponseTime: 10000,
  enableCache: true,
  enableOfflineMode: true
};

export function useHybridAIVoice(config: Partial<HybridAIConfig> = {}) {
  const fullConfig = { ...DEFAULT_CONFIG, ...config };
  
  // Estado principal
  const [state, setState] = useState<HybridAIState>({
    isConnected: false,
    isInitializing: false,
    currentEngine: 'hybrid',
    isListening: false,
    isSpeaking: false,
    isMuted: false,
    userTranscript: '',
    jesusTranscript: '',
    confidence: 0,
    responseTime: 0,
    sessionId: '',
    lastActivity: null,
    deviceInfo: null,
    engineRecommendation: 'auto',
    error: null
  });

  // Referências para clientes
  const whisperClientRef = useRef<WhisperLocalClient | null>(null);
  const aiClientRef = useRef<EnhancedAIClient | null>(null);
  const webSpeechRef = useRef<WebSpeechManager | null>(null);
  const sessionIdRef = useRef<string>('');

  // Hook OpenAI REMOVIDO - Bloqueado para Android
  const openAIHook = null; // OpenAI completamente desabilitado

  /**
   * Atualiza estado de forma segura
   */
  const updateState = useCallback((updates: Partial<HybridAIState>) => {
    setState(prev => ({ ...prev, ...updates, lastActivity: new Date() }));
  }, []);

  /**
   * Detecta dispositivo e escolhe engine
   */
  const detectAndChooseEngine = useCallback(async () => {
    console.log('🔍 [HybridAI] Detectando dispositivo e escolhendo engine...');

    try {
      const deviceInfo = await deviceDetector.detectDevice();
      const performanceInfo = await deviceDetector.analyzePerformance();
      const recommendedEngine = await getRecommendedEngine();

      console.log('📱 [HybridAI] Dispositivo detectado:', deviceInfo);
      console.log('📊 [HybridAI] Performance:', performanceInfo);
      console.log('🎯 [HybridAI] Engine recomendada:', recommendedEngine);

      // Determinar engine final
      let finalEngine = recommendedEngine;
      
      // SEGURANÇA CRÍTICA: Android NUNCA pode usar OpenAI
      if (deviceInfo?.isAndroid && (finalEngine === 'openai' || finalEngine === 'hybrid')) {
        console.warn('🚨 [HybridAI] BLOQUEIO DE SEGURANÇA: Android tentou usar OpenAI - forçando LOCAL');
        finalEngine = 'local';
      }
      
      if (fullConfig.forceEngine && fullConfig.forceEngine !== 'auto') {
        // Verificação adicional: mesmo com força, Android não pode usar OpenAI
        if (deviceInfo?.isAndroid && fullConfig.forceEngine === 'openai') {
          console.error('🚨 [HybridAI] BLOQUEIO CRÍTICO: Tentativa de forçar OpenAI em Android - NEGADO');
          finalEngine = 'local';
        } else {
          finalEngine = fullConfig.forceEngine;
        }
        console.log('🔧 [HybridAI] Engine forçada:', finalEngine);
      }

      updateState({
        deviceInfo,
        engineRecommendation: recommendedEngine,
        currentEngine: finalEngine as any
      });

      return { deviceInfo, performanceInfo, engine: finalEngine };

    } catch (error) {
      console.error('❌ [HybridAI] Erro na detecção:', error);
      throw error;
    }
  }, [fullConfig.forceEngine, updateState]);

  /**
   * Inicializa sistema híbrido
   */
  const initialize = useCallback(async () => {
    console.log('🚀 [HybridAI] ========== INICIANDO SISTEMA HÍBRIDO ==========');
    
    try {
      updateState({ isInitializing: true, error: null });

      // Detectar dispositivo e escolher engine
      const { deviceInfo, engine } = await detectAndChooseEngine();

      // Gerar session ID
      const sessionId = `hybrid_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
      sessionIdRef.current = sessionId;

      console.log(`🎯 [HybridAI] SEGURANÇA: Sempre usando sistema local (OpenAI bloqueado)`);

      // SEGURANÇA: OpenAI completamente bloqueado - sempre usar sistema local
      await initializeLocalSystem(deviceInfo);

      updateState({
        isConnected: true,
        isInitializing: false,
        sessionId,
        currentEngine: 'local',
        deviceInfo
      });

      console.log('✅ [HybridAI] ========== SISTEMA HÍBRIDO INICIALIZADO ==========');

      // Auto-start se configurado
      if (fullConfig.autoStart) {
        await startListening();
      }

    } catch (error) {
      console.error('❌ [HybridAI] Erro na inicialização:', error);
      updateState({
        error: `Erro ao inicializar: ${error.message}`,
        isInitializing: false,
        isConnected: false
      });
    }
  }, [fullConfig.autoStart, detectAndChooseEngine, updateState]);

  /**
   * OpenAI BLOQUEADO - Sempre usa sistema local
   */
  const initializeOpenAI = useCallback(async () => {
    console.log('🚫 [HybridAI] OpenAI BLOQUEADO - Forçando sistema local...');
    
    // SEGURANÇA: OpenAI completamente desabilitado
    const deviceInfo = state.deviceInfo || await deviceDetector();
    await initializeLocalSystem(deviceInfo);
    updateState({ currentEngine: 'local' });
  }, [state.deviceInfo, updateState]);

  /**
   * Inicializa sistema local para Android
   */
  const initializeLocalSystem = useCallback(async (deviceInfo: any) => {
    console.log('📱 [HybridAI] Inicializando sistema local...');

    if (!deviceInfo) {
      console.warn('⚠️ [HybridAI] deviceInfo não fornecido, detectando...');
      deviceInfo = await deviceDetector();
    }

    try {
      // Inicializar Whisper Local para STT
      whisperClientRef.current = new WhisperLocalClient({
        modelSize: deviceInfo?.isAndroid ? 'tiny' : 'base',
        language: 'pt',
        device: 'cpu',
        quantized: true,
        enableVAD: true
      });

      await whisperClientRef.current.initialize();
      console.log('✅ [HybridAI] Whisper Local inicializado');

      // Inicializar Enhanced AI Client para LLM
      aiClientRef.current = new EnhancedAIClient();
      await aiClientRef.current.initialize();
      console.log('✅ [HybridAI] Enhanced AI inicializado');

      // Inicializar Web Speech para TTS
      const speechConfig: WebSpeechConfig = {
        recognition: {
          continuous: true,
          interimResults: true,
          lang: fullConfig.language,
          maxAlternatives: 1
        },
        synthesis: {
          lang: fullConfig.language,
          rate: fullConfig.speechRate,
          pitch: fullConfig.speechPitch,
          volume: fullConfig.speechVolume
        }
      };

      webSpeechRef.current = new WebSpeechManager(speechConfig);
      console.log('✅ [HybridAI] Web Speech TTS inicializado');

    } catch (error) {
      console.error('❌ [HybridAI] Erro no sistema local:', error);
      
      // SEGURANÇA: Android NUNCA pode fazer fallback para OpenAI
      if (deviceInfo?.isAndroid) {
        console.error('🚨 [HybridAI] BLOQUEIO: Android não pode usar OpenAI mesmo em caso de erro');
        throw new Error('Sistema local falhou em Android - OpenAI bloqueado por segurança');
      }
      
      if (fullConfig.fallbackToOpenAI && !deviceInfo?.isAndroid) {
        console.log('🔄 [HybridAI] Fallback para OpenAI (apenas Desktop)...');
        await initializeOpenAI();
        updateState({ currentEngine: 'openai' });
      } else {
        throw error;
      }
    }
  }, [fullConfig, initializeOpenAI, updateState]);

  /**
   * Inicia escuta - SEMPRE usa sistema local
   */
  const startListening = useCallback(async () => {
    console.log('🎤 [HybridAI] Iniciando escuta...');

    try {
      // SEGURANÇA: Sempre usar sistema local (OpenAI bloqueado)
      if (whisperClientRef.current) {
        await whisperClientRef.current.startRecording();
        updateState({ isListening: true });
      } else {
        throw new Error('Sistema local não inicializado');
      }
    } catch (error) {
      console.error('❌ [HybridAI] Erro ao iniciar escuta:', error);
      updateState({ error: `Erro ao iniciar escuta: ${error.message}` });
    }
  }, [updateState]);

  /**
   * Para escuta - SEMPRE usa sistema local
   */
  const stopListening = useCallback(async () => {
    console.log('🛑 [HybridAI] Parando escuta...');

    try {
      // SEGURANÇA: Sempre usar sistema local (OpenAI bloqueado)
      if (whisperClientRef.current) {
        const response = await whisperClientRef.current.stopRecording();
        await handleLocalTranscription(response);
      } else {
        throw new Error('Sistema local não inicializado');
      }
    } catch (error) {
      console.error('❌ [HybridAI] Erro ao parar escuta:', error);
      updateState({ error: `Erro ao parar escuta: ${error.message}` });
    }
  }, [updateState]);

  /**
   * Processa transcrição local
   */
  const handleLocalTranscription = useCallback(async (response: WhisperResponse) => {
    console.log('🎯 [HybridAI] Processando transcrição local:', response.text);

    try {
      updateState({
        userTranscript: response.text,
        confidence: response.confidence,
        isListening: false
      });

      if (response.text.trim() && aiClientRef.current) {
        // Gerar resposta com IA local
        const startTime = Date.now();
        const aiResponse = await aiClientRef.current.generateResponse(response.text);
        const responseTime = Date.now() - startTime;

        updateState({
          jesusTranscript: aiResponse.content,
          responseTime
        });

        // Falar resposta
        if (webSpeechRef.current) {
          await webSpeechRef.current.speak(aiResponse.content);
        }
      }
    } catch (error) {
      console.error('❌ [HybridAI] Erro no processamento local:', error);
      updateState({ error: `Erro no processamento: ${error.message}` });
    }
  }, [updateState]);

  /**
   * Sincroniza com OpenAI hook quando necessário
   */
  // useEffect removido - OpenAI completamente bloqueado

  /**
   * Limpa recursos - SEMPRE sistema local
   */
  const disconnect = useCallback(async () => {
    console.log('🧹 [HybridAI] Desconectando...');

    try {
      // SEGURANÇA: OpenAI bloqueado, apenas limpar recursos locais
      if (whisperClientRef.current) {
        await whisperClientRef.current.dispose();
        whisperClientRef.current = null;
      }

      if (aiClientRef.current) {
        await aiClientRef.current.dispose();
        aiClientRef.current = null;
      }

      if (webSpeechRef.current) {
        webSpeechRef.current = null;
      }

      updateState({
        isConnected: false,
        isListening: false,
        isSpeaking: false,
        currentEngine: 'hybrid'
      });

    } catch (error) {
      console.error('❌ [HybridAI] Erro ao desconectar:', error);
    }
  }, [updateState]);

  /**
   * Alterna mute - SEMPRE sistema local
   */
  const toggleMute = useCallback(() => {
    // SEGURANÇA: OpenAI bloqueado, sempre usar sistema local
    updateState({ isMuted: !state.isMuted });
  }, [state.isMuted, updateState]);

  /**
   * Obtém estatísticas - SEMPRE sistema local
   */
  const getStats = useCallback(() => {
    // SEGURANÇA: OpenAI bloqueado, sempre retornar stats locais
    return {
      engine: 'local',
      whisperStats: whisperClientRef.current?.getStats(),
      aiStats: aiClientRef.current?.getStats(),
    };
  }, []);

  // Retornar interface unificada
  return {
    // Estado
    ...state,
    
    // Ações
    connect: initialize,
    disconnect,
    startRecording: startListening,
    stopRecording: stopListening,
    toggleMute,
    
    // Informações
    getStats,
    
    // Compatibilidade com hooks existentes
    isRecording: state.isListening,
    isPlaying: state.isSpeaking,
    input: state.userTranscript,
    output: state.jesusTranscript,
    
    // Informações específicas do híbrido
    currentEngine: state.currentEngine,
    deviceInfo: state.deviceInfo,
    engineRecommendation: state.engineRecommendation
  };
}