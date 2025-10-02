/**
 * Hook Web Speech AI - Substitui use-openai-realtime.tsx
 * Integra Web Speech API nativa com cliente de IA local
 * Otimizado para Android, sem dependências externas
 */

import { useState, useEffect, useRef, useCallback } from 'react';
import { WebSpeechManager, WebSpeechConfig, WebSpeechEvents } from '@/lib/web-speech-manager';
import { TinyLlamaClient, TinyLlamaResponse, TinyLlamaConfig } from '@/lib/tinyllama-client';
import { falarTexto } from '@/lib/native-tts';
import { WebSpeechAIState, WebSpeechAIConfig, DEFAULT_WEB_SPEECH_AI_CONFIG } from '../types/web-speech-ai';
// Importar tipos globais da Web Speech API
import '../types/web-speech-api.d.ts';

export function useWebSpeechAI(config: Partial<WebSpeechAIConfig> = {}) {
  const fullConfig = { ...DEFAULT_WEB_SPEECH_AI_CONFIG, ...config };
  
  // Estado principal
  const [state, setState] = useState<WebSpeechAIState>({
    isConnected: false,
    isInitializing: false,
    isListening: false,
    isSpeaking: false,
    isMuted: false,
    error: null,
    userTranscript: '',
    jesusTranscript: '',
    sessionId: '',
    lastActivity: null,
    responseTime: 0,
    confidence: 0
  });
  
  // Verificar suporte do navegador
  const browserSupported = WebSpeechManager.isSupported();
  
  // Referências para managers
  const webSpeechRef = useRef<WebSpeechManager | null>(null);
  const aiClientRef = useRef<TinyLlamaClient | null>(null);
  const silenceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const sessionIdRef = useRef<string>('');

  /**
   * Atualiza estado de forma segura
   */
  const updateState = useCallback((updates: Partial<WebSpeechAIState>) => {
    setState(prev => ({ ...prev, ...updates, lastActivity: new Date() }));
  }, []);

  /**
   * Gera ID de sessão único
   */
  const generateSessionId = useCallback(() => {
    return `session_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }, []);

  // Verificar suporte do navegador e definir erro se necessário
  useEffect(() => {
    if (!browserSupported) {
      const isAndroid = /Android/i.test(navigator.userAgent);
      const isHTTPS = window.location.protocol === 'https:';
      
      console.log('❌ [useWebSpeechAI] Navegador não suportado, definindo erro', {
        isAndroid,
        isHTTPS,
        userAgent: navigator.userAgent.substring(0, 100)
      });
      
      let errorMessage = 'Navegador não suportado. Use Chrome, Edge ou Firefox para melhor experiência.';
      
      if (isAndroid && !isHTTPS) {
        errorMessage = 'Para Android, é necessário HTTPS. Acesse via ngrok ou servidor seguro.';
      } else if (isAndroid) {
        errorMessage = 'Tente atualizar seu navegador ou use Chrome/Firefox mais recente no Android.';
      }
      
      updateState({ error: errorMessage });
    }
  }, [browserSupported, updateState]);

  /**
   * Inicializa Web Speech API e AI Client com retry logic
   */
  const initialize = useCallback(async () => {
    const timestamp = new Date().toISOString();
    const userAgent = navigator.userAgent;
    const isAndroid = /Android/i.test(userAgent);
    
    console.log(`🚀 [WebSpeechAI] Inicializando sistema... (${timestamp})`);
    console.log(`📱 [WebSpeechAI] Dispositivo: ${isAndroid ? 'Android' : 'Outro'}`);
    console.log(`🌐 [WebSpeechAI] User Agent: ${userAgent}`);
    console.log(`🔧 [WebSpeechAI] Estado atual:`, {
      isInitializing: state.isInitializing,
      isConnected: state.isConnected,
      error: state.error
    });
    
    // Evitar múltiplas inicializações simultâneas
    if (state.isInitializing) {
      console.log('⚠️ [WebSpeechAI] Inicialização já em andamento, aguardando...');
      return;
    }
    
    try {
      console.log('🔄 [WebSpeechAI] Atualizando estado para inicialização...');
      updateState({ isInitializing: true, error: null });

      // Verificar suporte do navegador
      console.log('🔍 [WebSpeechAI] Verificando suporte do navegador...');
      console.log('🔍 [WebSpeechAI] WebSpeechManager disponível:', !!WebSpeechManager);
      console.log('🔍 [WebSpeechAI] WebSpeechManager.isSupported:', typeof WebSpeechManager.isSupported);
      
      if (!WebSpeechManager.isSupported()) {
        const errorMsg = 'Web Speech API não é suportada neste navegador';
        console.error('❌ [WebSpeechAI] Erro de suporte:', errorMsg);
        throw new Error(errorMsg);
      }
      console.log('✅ [WebSpeechAI] Suporte do navegador verificado com sucesso');

      // Gerar session ID
      console.log('🆔 [WebSpeechAI] Gerando session ID...');
      const sessionId = generateSessionId();
      sessionIdRef.current = sessionId;
      console.log('✅ [WebSpeechAI] Session ID gerado:', sessionId);

      // Configurar Web Speech Manager
      console.log('⚙️ [WebSpeechAI] Configurando Web Speech Manager...');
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
      console.log('⚙️ [WebSpeechAI] Configuração criada:', speechConfig);

      console.log('🎤 [WebSpeechAI] Inicializando Web Speech Manager...');
      try {
        webSpeechRef.current = new WebSpeechManager(speechConfig);
        console.log('✅ [WebSpeechAI] Web Speech Manager criado com sucesso');
      } catch (speechError) {
        console.error('❌ [WebSpeechAI] Erro ao criar Web Speech Manager:', speechError);
        throw speechError;
      }
      console.log('🔧 WebSpeechManager criado:', webSpeechRef.current);
      console.log('🔧 Função speak disponível:', typeof webSpeechRef.current.speak);
      
      // Configurar eventos
      console.log('🎧 [WebSpeechAI] Configurando eventos do Web Speech Manager...');
      const events: WebSpeechEvents = {
        onSpeechStart: () => {
          updateState({ isListening: true });
          console.log('[WebSpeechAI] Usuário começou a falar');
        },
        
        onSpeechEnd: () => {
          updateState({ isListening: false });
          console.log('[WebSpeechAI] Usuário parou de falar');
        },
        
        onSpeechResult: (transcript, isFinal) => {
          console.log('🎤 [onSpeechResult] Transcript recebido:', transcript);
          console.log('🎤 [onSpeechResult] isFinal:', isFinal);
          console.log('🎤 [onSpeechResult] transcript.trim():', transcript.trim());
          
          updateState({ 
            userTranscript: transcript,
            confidence: 0.9 // Valor padrão para confidence
          });
          
          if (isFinal && transcript.trim()) {
            console.log('🎯 [onSpeechResult] Chamando handleUserSpeech com:', transcript.trim());
            handleUserSpeech(transcript.trim());
          } else {
            console.log('❌ [onSpeechResult] NÃO chamando handleUserSpeech - isFinal:', isFinal, 'transcript vazio:', !transcript.trim());
          }
        },
        
        onSpeechError: (error) => {
          console.error('[WebSpeechAI] Erro no reconhecimento:', error);
          
          // Filtrar erros comuns que não são críticos durante inicialização
          if (error.includes('no-speech') || error.includes('aborted')) {
            console.log('ℹ️ [WebSpeechAI] Erro não crítico ignorado durante inicialização:', error);
            return;
          }
          
          // Filtrar erros técnicos e fornecer mensagens amigáveis
          let userFriendlyError = error;
          
          // Se o erro já foi tratado no WebSpeechManager (mensagem amigável), usar diretamente
          if (error.includes('Permissão de microfone negada')) {
            userFriendlyError = error;
          } else {
            // Tratar outros erros técnicos
            switch (error) {
              case 'no-speech':
                userFriendlyError = 'Nenhuma fala detectada. Tente falar mais alto ou mais próximo do microfone.';
                break;
              case 'audio-capture':
                userFriendlyError = 'Erro ao capturar áudio. Verifique se o microfone está funcionando.';
                break;
              case 'network':
                userFriendlyError = 'Erro de conexão. Verifique sua internet e tente novamente.';
                break;
              case 'not-allowed':
                userFriendlyError = 'Permissão de microfone negada. Permita o acesso ao microfone nas configurações do navegador.';
                break;
              case 'service-not-allowed':
                userFriendlyError = 'Serviço de reconhecimento não permitido. Tente recarregar a página.';
                break;
              case 'bad-grammar':
                userFriendlyError = 'Erro na configuração de reconhecimento. Tente novamente.';
                break;
              case 'language-not-supported':
                userFriendlyError = 'Idioma não suportado pelo navegador.';
                break;
              default:
                userFriendlyError = `Erro no reconhecimento de voz. Tente novamente.`;
            }
          }
          
          updateState({ error: userFriendlyError });
        },
        
        onSpeakStart: () => {
          updateState({ isSpeaking: true });
          console.log('[WebSpeechAI] Jesus começou a falar');
        },
        
        onSpeakEnd: () => {
          updateState({ isSpeaking: false });
          console.log('🔊 [WebSpeechAI] Jesus terminou de falar');
          console.log('🔍 [WebSpeechAI] AutoStart config:', fullConfig.autoStart);
          console.log('🔍 [WebSpeechAI] isListening:', state.isListening);
          console.log('🔍 [WebSpeechAI] isSpeaking:', state.isSpeaking);
          
          // Se autoStart estiver ativo e não estivermos falando, reiniciar escuta
          if (fullConfig.autoStart && !state.isListening) {
            console.log('🔄 [WebSpeechAI] ✅ AutoStart ativo - reiniciando escuta após Jesus falar');
            setTimeout(() => {
              console.log('🔍 [WebSpeechAI] Verificando condições para reiniciar:');
              console.log('🔍 [WebSpeechAI] - webSpeechRef.current:', !!webSpeechRef.current);
              console.log('🔍 [WebSpeechAI] - state.isListening:', state.isListening);
              console.log('🔍 [WebSpeechAI] - state.isSpeaking:', state.isSpeaking);
              
              if (webSpeechRef.current && !state.isListening && !state.isSpeaking) {
                console.log('🎤 [WebSpeechAI] ✅ REINICIANDO escuta automática...');
                webSpeechRef.current.startListening();
              } else {
                console.log('❌ [WebSpeechAI] Condições não atendidas para reiniciar escuta');
              }
            }, 500); // Pequeno delay para evitar conflitos
          } else {
            console.log('❌ [WebSpeechAI] AutoStart não ativo ou usuário está falando');
          }
        },
        
        onSpeakError: (error) => {
          console.error('[WebSpeechAI] Erro na síntese:', error);
          
          // Filtrar erros de síntese e fornecer mensagens amigáveis
          let userFriendlyError = 'Erro na reprodução de áudio. Verifique o volume e tente novamente.';
          
          if (error.includes('not-allowed') || error.includes('permission')) {
            userFriendlyError = 'Permissão de áudio negada. Permita a reprodução de áudio no navegador.';
          } else if (error.includes('network') || error.includes('connection')) {
            userFriendlyError = 'Erro de conexão durante a síntese de voz. Verifique sua internet.';
          } else if (error.includes('synthesis') || error.includes('voice')) {
            userFriendlyError = 'Erro na síntese de voz. Tente novamente em alguns segundos.';
          }
          
          updateState({ error: userFriendlyError, isSpeaking: false });
        }
      };

      // Configurar eventos usando o método on()
      console.log('🎧 [WebSpeechAI] Registrando eventos...');
      try {
        webSpeechRef.current.on(events);
        console.log('✅ [WebSpeechAI] Eventos registrados com sucesso');
      } catch (eventsError) {
        console.error('❌ [WebSpeechAI] Erro ao registrar eventos:', eventsError);
        throw eventsError;
      }

      // Inicializar TinyLlama Client com retry logic
      console.log('🤖 [WebSpeechAI] Preparando configuração da IA...');
      const tinyLlamaConfig: TinyLlamaConfig = {
        modelName: 'Xenova/TinyLlama-1.1B-Chat-v1.0',
        maxTokens: 150,
        temperature: 0.7,
        device: 'cpu', // CPU para compatibilidade máxima
        dtype: 'q8', // Quantização 8-bit para otimização
        jesusPersona: fullConfig.jesusPersona
      };
      console.log('🤖 [WebSpeechAI] Configuração da IA criada:', tinyLlamaConfig);

      console.log('🤖 [TinyLlama] Inicializando modelo de IA...');
      console.log('🤖 [TinyLlama] TinyLlamaClient disponível:', !!TinyLlamaClient);
      console.log('🤖 [TinyLlama] Tipo TinyLlamaClient:', typeof TinyLlamaClient);
      
      // Retry logic para inicialização da IA
      let aiInitialized = false;
      let lastError: Error | null = null;
      
      for (let attempt = 1; attempt <= 3; attempt++) {
        try {
          console.log(`🤖 [TinyLlama] === TENTATIVA ${attempt}/3 DE INICIALIZAÇÃO ===`);
          console.log(`🤖 [TinyLlama] Timestamp: ${new Date().toISOString()}`);
          
          // Verificar se a classe está disponível
          console.log('🔍 [TinyLlama] Verificando disponibilidade da classe...');
          if (!TinyLlamaClient) {
            const errorMsg = 'TinyLlamaClient não está disponível - problema de importação';
            console.error('❌ [TinyLlama] Erro de importação:', errorMsg);
            throw new Error(errorMsg);
          }
          console.log('✅ [TinyLlama] Classe TinyLlamaClient disponível');
          
          console.log('🏗️ [TinyLlama] Criando instância do TinyLlamaClient...');
          try {
            aiClientRef.current = new TinyLlamaClient(tinyLlamaConfig);
            console.log('✅ [TinyLlama] Instância criada com sucesso');
          } catch (constructorError) {
            console.error('❌ [TinyLlama] Erro no construtor:', constructorError);
            throw constructorError;
          }
          
          if (!aiClientRef.current) {
            const errorMsg = 'Falha ao criar instância do TinyLlamaClient';
            console.error('❌ [TinyLlama] Instância nula:', errorMsg);
            throw new Error(errorMsg);
          }
          
          console.log('🔍 [TinyLlama] Verificando método initialize...');
          if (typeof aiClientRef.current.initialize !== 'function') {
            const errorMsg = 'Método initialize não está disponível na instância';
            console.error('❌ [TinyLlama] Método não disponível:', errorMsg);
            console.log('🔍 [TinyLlama] Métodos disponíveis:', Object.getOwnPropertyNames(aiClientRef.current));
            throw new Error(errorMsg);
          }
          console.log('✅ [TinyLlama] Método initialize disponível');
          
          console.log('🚀 [TinyLlama] Carregando modelo... (pode demorar alguns segundos)');
          
          const startTime = Date.now();
          try {
            await aiClientRef.current.initialize();
            const loadTime = Date.now() - startTime;
            console.log(`✅ [TinyLlama] Modelo carregado com sucesso em ${loadTime}ms (tentativa ${attempt})`);
            aiInitialized = true;
            break;
          } catch (initError) {
            console.error('❌ [TinyLlama] Erro durante initialize():', initError);
            throw initError;
          }
          
        } catch (error) {
          lastError = error instanceof Error ? error : new Error('Erro desconhecido');
          console.error(`❌ [TinyLlama] Tentativa ${attempt}/3 falhou:`, {
            message: lastError.message,
            stack: lastError.stack,
            name: lastError.name
          });
          
          // Limpar referência em caso de erro
          aiClientRef.current = null;
          
          // Se não é a última tentativa, aguardar antes de tentar novamente
          if (attempt < 3) {
            const waitTime = attempt * 500;
            console.log(`⏳ [TinyLlama] Aguardando ${waitTime}ms antes da próxima tentativa...`);
            await new Promise(resolve => setTimeout(resolve, waitTime));
          }
        }
      }
      
      // Se todas as tentativas falharam, lançar o último erro
      if (!aiInitialized && lastError) {
        console.error('❌ [TinyLlama] TODAS AS TENTATIVAS FALHARAM. Último erro:', lastError);
        throw lastError;
      }
      
      console.log('🎉 [TinyLlama] IA inicializada com sucesso após retry logic!');

      console.log('🔄 [WebSpeechAI] DEFININDO isConnected = true...');
      updateState({ 
        isConnected: true, 
        isInitializing: false,
        sessionId,
        error: null
      });

      console.log('✅ [WebSpeechAI] Sistema inicializado com sucesso!');
      console.log('🔍 [WebSpeechAI] Estado após inicialização:', {
        isConnected: true,
        isInitializing: false,
        sessionId,
        webSpeechRef: !!webSpeechRef.current
      });

    } catch (error) {
      console.error('[WebSpeechAI] Erro na inicialização após todas as tentativas:', error);
      
      // Filtrar erros técnicos e fornecer mensagens amigáveis
      const errorMessage = error instanceof Error ? error.message : 'Erro desconhecido na inicialização';
      let userFriendlyError = 'Erro ao inicializar o sistema. Tente recarregar a página.';
      
      if (errorMessage.includes('not-allowed') || errorMessage.includes('permission')) {
        userFriendlyError = 'Permissão negada. Permita o acesso ao microfone e recarregue a página.';
      } else if (errorMessage.includes('network') || errorMessage.includes('connection')) {
        userFriendlyError = 'Erro de conexão. Verifique sua internet e tente novamente.';
      } else if (errorMessage.includes('Web Speech API')) {
        userFriendlyError = 'Navegador não suportado. Use Chrome, Edge ou Firefox.';
      } else if (errorMessage.includes('model') || errorMessage.includes('ai')) {
        userFriendlyError = 'Erro ao carregar o sistema de IA. Tente recarregar a página.';
      }
      
      updateState({ 
        error: userFriendlyError,
        isInitializing: false,
        isConnected: false
      });
    }
  }, [fullConfig, updateState, generateSessionId, state.isInitializing]);

  /**
   * Processa fala do usuário e gera resposta
   */
  const handleUserSpeech = useCallback(async (transcript: string) => {
    console.log('🎯 [handleUserSpeech] Processando:', transcript);
    
    if (!aiClientRef.current || !webSpeechRef.current) {
      console.error('❌ [handleUserSpeech] Managers não inicializados');
      console.error('❌ [handleUserSpeech] aiClientRef.current:', !!aiClientRef.current);
      console.error('❌ [handleUserSpeech] webSpeechRef.current:', !!webSpeechRef.current);
      console.error('❌ [handleUserSpeech] Estado atual isConnected:', state.isConnected);
      console.error('❌ [handleUserSpeech] Estado atual isInitializing:', state.isInitializing);
      return;
    }

    try {
      console.log('🔄 [handleUserSpeech] ========== ETAPA 1: PREPARAÇÃO ==========');
      console.log('🔄 [handleUserSpeech] Processando fala do usuário...');
      console.log('🔄 [handleUserSpeech] TinyLlama está pronto:', aiClientRef.current.isReady());
      console.log('🔄 [handleUserSpeech] aiClientRef.current type:', typeof aiClientRef.current);
      console.log('🔄 [handleUserSpeech] generateResponse disponível:', typeof aiClientRef.current.generateResponse);

      // Gerar resposta usando TinyLlama
      console.log('🤖 [handleUserSpeech] ========== ETAPA 2: GERAÇÃO DE RESPOSTA ==========');
      console.log('🤖 [handleUserSpeech] Chamando aiClientRef.current.generateResponse...');
      console.log('🤖 [handleUserSpeech] Input para TinyLlama:', transcript);
      console.log('🤖 [handleUserSpeech] Timestamp antes da geração:', new Date().toISOString());
      
      const startTime = Date.now();
      const tinyLlamaResponse: TinyLlamaResponse = await aiClientRef.current.generateResponse(transcript);
      const responseTime = Date.now() - startTime;
      
      console.log('✅ [handleUserSpeech] ========== RESPOSTA GERADA COM SUCESSO ==========');
      console.log('✅ [handleUserSpeech] Tempo de geração:', responseTime + 'ms');
      console.log('✅ [handleUserSpeech] Resposta completa:', tinyLlamaResponse.content);
      console.log('✅ [handleUserSpeech] Tokens gerados:', tinyLlamaResponse.tokensGenerated);
      console.log('✅ [handleUserSpeech] Modelo usado:', tinyLlamaResponse.model);

      // Atualizar estado com a resposta
      updateState({
        jesusTranscript: tinyLlamaResponse.content,
        responseTime: tinyLlamaResponse.processingTime,
        confidence: 0.95 // TinyLlama sempre tem alta confiança
      });

      // **TTS NATIVO DE CUSTO ZERO:** Dar voz ao personagem usando falarTexto (sem conflito de AudioContext)
      console.log('🗣️ [handleUserSpeech] ========== INICIANDO TTS NATIVO ==========');
      console.log('🗣️ [handleUserSpeech] Texto da resposta do TinyLlamaClient:', tinyLlamaResponse.content);
      
      // 🚨 CORREÇÃO CRÍTICA: Usar falarTexto em vez de webSpeechRef.current.speak() para evitar conflito de AudioContext
      console.log('🎬 [handleUserSpeech] Definindo isSpeaking: true ANTES do TTS para ativar vídeo');
      updateState({ isSpeaking: true });
      
      try {
        // Usar falarTexto (TTS nativo) em vez de webSpeechRef.current.speak() para evitar parar o reconhecimento
        console.log('🔊 [handleUserSpeech] Usando falarTexto (TTS nativo sem conflito)');
        console.log('🔊 [handleUserSpeech] Função falarTexto disponível:', typeof falarTexto);
        
        // O falarTexto não interfere com o reconhecimento de voz
        await falarTexto(tinyLlamaResponse.content, () => {
          // Callback executado quando o TTS termina
          console.log('🎬 [handleUserSpeech] Callback do TTS: Definindo isSpeaking: false');
          updateState({ isSpeaking: false });
          
          // O reconhecimento continua ativo automaticamente (não foi parado)
          console.log('🎤 [handleUserSpeech] Reconhecimento continua ativo (não foi interrompido)');
        });
        
        console.log('✅ [handleUserSpeech] TTS nativo iniciado com sucesso');
        console.log('🎯 [handleUserSpeech] Estado isSpeaking será atualizado pelo callback do falarTexto');
        
      } catch (ttsError) {
        console.error('❌ [handleUserSpeech] Erro no TTS nativo:', ttsError);
        console.log('📱 [handleUserSpeech] Fallback: Resposta exibida apenas como texto');
        
        // Em caso de erro, garantir que isSpeaking seja false
        updateState({ isSpeaking: false });
        // Não falhar completamente - a resposta de texto ainda está disponível
      }

      console.log('🎯 [handleUserSpeech] ========== CONCLUÍDO COM SUCESSO ==========');
    } catch (error) {
      console.error('❌ [handleUserSpeech] ========== ERRO GERAL ==========');
      console.error('❌ [handleUserSpeech] Erro:', error);
      console.error('❌ [handleUserSpeech] Tipo do erro:', typeof error);
      console.error('❌ [handleUserSpeech] Stack:', error.stack);
      console.error('❌ [handleUserSpeech] Nome do erro:', error.name);
      console.error('❌ [handleUserSpeech] Mensagem do erro:', error.message);
      
      // Análise detalhada do erro
      let errorSource = 'DESCONHECIDO';
      let errorDetails = '';
      
      if (error.stack) {
        if (error.stack.includes('generateResponse')) {
          errorSource = 'TINYLLAMA';
          errorDetails = 'Erro na geração de resposta do TinyLlama';
        } else if (error.stack.includes('speak') || error.stack.includes('synthesis')) {
          errorSource = 'SPEECH_SYNTHESIS';
          errorDetails = 'Erro na síntese de voz';
        } else if (error.stack.includes('WebSpeech')) {
          errorSource = 'WEB_SPEECH';
          errorDetails = 'Erro no WebSpeechManager';
        }
      }
      
      console.error('❌ [handleUserSpeech] Fonte do erro identificada:', errorSource);
      console.error('❌ [handleUserSpeech] Detalhes:', errorDetails);
      
      // Detectar tipos específicos de erro
      const errorMessage = error?.message?.toLowerCase() || '';
      const errorName = error?.name?.toLowerCase() || '';
      
      // Verificar se é um erro de interrupção
      const isInterrupted = 
        errorMessage.includes('interrupted') ||
        errorMessage.includes('aborted') ||
        errorMessage.includes('timeout') ||
        errorName.includes('aborterror') ||
        error?.code === 'ABORT_ERR';
      
      // Detectar se é Android para mensagem específica
      const isAndroid = typeof navigator !== 'undefined' && 
        navigator.userAgent.toLowerCase().includes('android');
      
      // Categorizar o erro baseado na análise anterior e tipo de interrupção
      let userFriendlyError = 'Erro ao processar sua mensagem. Tente novamente.';
      
      if (isInterrupted) {
        errorSource = 'INTERRUPTED';
        if (isAndroid) {
          userFriendlyError = '✅ Android detectado! Modo texto ativado para melhor compatibilidade.';
        } else {
          userFriendlyError = 'Operação interrompida. Isso pode acontecer em dispositivos móveis. Tente novamente.';
        }
      } else if (errorSource === 'TINYLLAMA') {
        if (isAndroid) {
          userFriendlyError = 'Modo Android detectado. Usando resposta otimizada.';
        } else {
          userFriendlyError = 'Erro no sistema de IA. Tente novamente.';
        }
      } else if (errorSource === 'SPEECH_SYNTHESIS') {
        userFriendlyError = 'Erro na síntese de voz. Tente novamente.';
      } else if (errorSource === 'WEB_SPEECH') {
        userFriendlyError = 'Erro no reconhecimento de voz. Tente novamente.';
      } else if (errorMessage.includes('permission') || errorMessage.includes('denied')) {
        errorSource = 'PERMISSION';
        userFriendlyError = 'Permissão negada. Verifique as configurações do navegador.';
      } else if (errorMessage.includes('network') || errorMessage.includes('connection')) {
        errorSource = 'NETWORK';
        userFriendlyError = 'Erro de conexão. Verifique sua internet.';
      }
      
      console.log('🔍 [handleUserSpeech] Fonte final do erro:', errorSource);
      console.log('🔍 [handleUserSpeech] Erro de interrupção:', isInterrupted);
      console.log('🔍 [handleUserSpeech] Mensagem amigável:', userFriendlyError);
      
      // Adicionar informações de debug para desenvolvimento
      if (process.env.NODE_ENV === 'development') {
        userFriendlyError += ` [DEBUG: ${errorSource} - ${errorMessage.substring(0, 50)}]`;
      }
      
      updateState({ error: userFriendlyError });
    } finally {
      console.log('🔄 handleUserSpeech - Processing finalizado');
    }
  }, [updateState]);

  /**
   * Inicia escuta
   */
  const startListening = useCallback(async () => {
    console.log('🎤 [MANUAL DEBUG] startListening chamado!');
    console.log('🎤 [MANUAL DEBUG] Estado atual:', {
      isConnected: state.isConnected,
      isListening: state.isListening,
      isSpeaking: state.isSpeaking,
      error: state.error
    });
    console.log('🎤 [MANUAL DEBUG] webSpeechRef.current:', !!webSpeechRef.current);
    
    if (!webSpeechRef.current) {
      console.error('❌ [MANUAL DEBUG] Web Speech Manager não inicializado');
      return;
    }

    try {
      console.log('🎤 [MANUAL DEBUG] Chamando webSpeechRef.current.startListening()...');
      await webSpeechRef.current.startListening();
      console.log('✅ [MANUAL DEBUG] webSpeechRef.current.startListening() executado com sucesso!');
      
      updateState({ error: null });
      console.log('✅ [MANUAL DEBUG] Estado atualizado - error: null');
      console.log('✅ [WebSpeechAI] Escuta iniciada com sucesso');
    } catch (error) {
      console.error('❌ [MANUAL DEBUG] Erro ao iniciar escuta:', error);
      console.error('❌ [MANUAL DEBUG] Tipo do erro:', typeof error);
      console.error('❌ [MANUAL DEBUG] Stack trace:', error instanceof Error ? error.stack : 'N/A');
      
      // Filtrar erros técnicos e fornecer mensagens amigáveis
      const errorMessage = error instanceof Error ? error.message : 'Erro ao iniciar escuta';
      let userFriendlyError = 'Erro ao iniciar reconhecimento de voz. Tente novamente.';
      
      if (errorMessage.includes('not-allowed') || errorMessage.includes('permission')) {
        userFriendlyError = 'Permissão de microfone negada. Permita o acesso ao microfone e tente novamente.';
      } else if (errorMessage.includes('network') || errorMessage.includes('connection')) {
        userFriendlyError = 'Erro de conexão. Verifique sua internet e tente novamente.';
      } else if (errorMessage.includes('audio-capture') || errorMessage.includes('microphone')) {
        userFriendlyError = 'Erro no microfone. Verifique se está conectado e funcionando.';
      }
      
      console.log('❌ [MANUAL DEBUG] Mensagem amigável:', userFriendlyError);
      updateState({ error: userFriendlyError });
    }
  }, [updateState, state]);

  /**
   * Para escuta
   */
  const stopListening = useCallback(() => {
    if (!webSpeechRef.current) {
      console.error('[WebSpeechAI] Web Speech Manager não inicializado');
      return;
    }

    webSpeechRef.current.stopListening();
    updateState({ isListening: false });
    console.log('[WebSpeechAI] Escuta parada');
  }, [updateState]);

  /**
   * Teste de síntese de voz (para debug Android)
   */
  const testSpeech = useCallback(async () => {
    console.log('🔊 [TEST] Iniciando teste de síntese de voz...');
    
    if (!webSpeechRef.current) {
      console.error('❌ [TEST] Web Speech Manager não inicializado');
      return;
    }

    try {
      const testMessage = 'Olá! Este é um teste de síntese de voz no Android.';
      console.log('🔊 [TEST] Falando:', testMessage);
      
      await webSpeechRef.current.speak(testMessage);
      console.log('✅ [TEST] Síntese de voz executada com sucesso');
    } catch (error) {
      console.error('❌ [TEST] Erro na síntese de voz:', error);
    }
  }, []);

  /**
   * Para fala atual
   */
  const stopSpeaking = useCallback(() => {
    if (!webSpeechRef.current) {
      console.error('[WebSpeechAI] Web Speech Manager não inicializado');
      return;
    }

    webSpeechRef.current.stopSpeaking();
    updateState({ isSpeaking: false });
    console.log('[WebSpeechAI] Fala interrompida');
  }, [updateState]);

  /**
   * Função específica para parar IMEDIATAMENTE o microfone (para usar quando IA está falando)
   */
  const forceStopListening = useCallback(() => {
    console.log('🚨 FORÇA PARADA DO MICROFONE - IA está falando');
    
    if (!webSpeechRef.current) {
      console.error('[WebSpeechAI] Web Speech Manager não inicializado');
      return;
    }

    // Para imediatamente a escuta
    webSpeechRef.current.stopListening();
    updateState({ isListening: false });
    console.log('🚨 Microfone forçadamente parado');
  }, [updateState]);

  /**
   * Função speak para síntese de voz direta
   * Baseada no backup que funcionava
   */
  const speak = useCallback((text: string) => {
    console.log('🎤 [speak] Iniciando síntese de voz direta...');
    console.log('🎤 [speak] Texto:', text);
    
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        // Cancelar qualquer fala anterior
        speechSynthesis.cancel();
        
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.lang = "pt-BR";
        utterance.rate = 0.9;
        utterance.pitch = 1;
        
        // Detectar Android para configurações específicas
        const isAndroid = typeof navigator !== 'undefined' && 
          navigator.userAgent.toLowerCase().includes('android');
        
        if (isAndroid) {
          console.log('📱 [speak] Android detectado - usando configurações otimizadas');
          utterance.rate = 0.8; // Mais lento no Android
          utterance.volume = 1.0; // Volume máximo
        }
        
        utterance.onstart = () => {
          console.log('🎤 [speak] Síntese iniciada');
          updateState({ isSpeaking: true });
        };
        
        utterance.onend = () => {
          console.log('🎤 [speak] Síntese concluída');
          updateState({ isSpeaking: false });
        };
        
        utterance.onerror = (error) => {
          console.error('❌ [speak] Erro na síntese:', error);
          updateState({ isSpeaking: false });
        };
        
        speechSynthesis.speak(utterance);
        console.log('✅ [speak] Comando de fala enviado');
        
      } catch (error) {
        console.error('❌ [speak] Erro geral na síntese:', error);
        updateState({ isSpeaking: false });
      }
    } else {
      console.warn('⚠️ [speak] Speech Synthesis não disponível neste navegador');
    }
  }, [updateState]);

  // Toggle mute
  const toggleMute = useCallback(() => {
    const newMutedState = !state.isMuted;
    
    if (newMutedState) {
      stopListening();
      stopSpeaking();
    }
    
    updateState({ isMuted: newMutedState });
    console.log('[WebSpeechAI] Mute:', newMutedState);
  }, [state.isMuted, stopListening, stopSpeaking, updateState]);

  /**
   * Desconecta e limpa recursos
   */
  const disconnect = useCallback(() => {
    try {
      // Parar timers
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
        silenceTimerRef.current = null;
      }

      // Parar Web Speech
      if (webSpeechRef.current) {
        webSpeechRef.current.stopListening();
        webSpeechRef.current.stopSpeaking();
        webSpeechRef.current.destroy();
        webSpeechRef.current = null;
      }

      // Limpar AI Client
      if (aiClientRef.current) {
        aiClientRef.current.clearHistory();
        aiClientRef.current = null;
      }

      updateState({
        isConnected: false,
        isListening: false,
        isSpeaking: false,
        userTranscript: '',
        jesusTranscript: '',
        error: null
      });

      console.log('[WebSpeechAI] Desconectado com sucesso');

    } catch (error) {
      console.error('[WebSpeechAI] Erro ao desconectar:', error);
    }
  }, [updateState]);

  /**
   * Limpa transcrições
   */
  const clearTranscripts = useCallback(() => {
    updateState({
      userTranscript: '',
      jesusTranscript: ''
    });
    
    if (aiClientRef.current) {
      aiClientRef.current.clearHistory();
    }
    
    console.log('[WebSpeechAI] Transcrições limpas');
  }, [updateState]);

  /**
   * Obtém estatísticas da sessão
   */
  const getSessionStats = useCallback(() => {
    if (!aiClientRef.current) return null;
    
    return {
      ...aiClientRef.current.getStats(),
      sessionId: sessionIdRef.current,
      isConnected: state.isConnected,
      lastActivity: state.lastActivity,
      currentResponseTime: state.responseTime
    };
  }, [state.isConnected, state.lastActivity, state.responseTime]);

  /**
   * Atualiza a persona do Jesus dinamicamente
   */
  const updatePersona = useCallback((newPersona: string) => {
    if (aiClientRef.current) {
      aiClientRef.current.updatePersona(newPersona);
      console.log('[WebSpeechAI] Persona atualizada:', newPersona);
    }
  }, []);

  // Cleanup no unmount
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  // Auto-inicialização se configurado
  useEffect(() => {
    if (fullConfig.autoStart && !state.isConnected && !state.isInitializing) {
      initialize();
    }
  }, [fullConfig.autoStart, state.isConnected, state.isInitializing, initialize]);

  // 🚨 SAUDAÇÃO AUTOMÁTICA: useEffect baseado em autoStart e isConnected
  useEffect(() => {
    // Condições para executar a saudação automática:
    // 1. autoStart deve estar habilitado
    // 2. Sistema deve estar conectado
    // 3. Não deve estar falando ou escutando (sistema livre)
    const shouldGreet = fullConfig.autoStart && 
                       state.isConnected && 
                       !state.isSpeaking && 
                       !state.isListening;
    
    console.log('🔍 [WebSpeechAI] useEffect da saudação automática - verificando condições...');
    console.log('🔍 [WebSpeechAI] Condições:', {
      autoStart: fullConfig.autoStart,
      isConnected: state.isConnected,
      isSpeaking: state.isSpeaking,
      isListening: state.isListening,
      shouldGreet
    });
    
    if (shouldGreet) {
      console.log('🙏 [WebSpeechAI] ✅ CONDIÇÕES ATENDIDAS - Iniciando saudação automática...');
      
      // Aguardar um pouco para garantir que tudo está inicializado
      const greetingTimer = setTimeout(async () => {
        const greetingMessage = 'A paz esteja contigo, meu filho. Como posso abençoar seu coração hoje?';
        console.log('🙏 [WebSpeechAI] ========== INICIANDO SAUDAÇÃO AUTOMÁTICA ==========');
        console.log('🙏 [WebSpeechAI] Mensagem:', greetingMessage);
        
        // 🚨 CORREÇÃO CRÍTICA: Definir isSpeaking ANTES do TTS para ativar o vídeo
        console.log('🎬 [WebSpeechAI] Definindo isSpeaking: true ANTES do TTS para ativar vídeo');
        updateState({ 
          isSpeaking: true,
          jesusTranscript: greetingMessage 
        });
        
        // Falar a saudação usando TTS nativo com callback
        try {
          console.log('🙏 [WebSpeechAI] Chamando falarTexto com callback...');
          
          await falarTexto(greetingMessage, () => {
            // 🚨 CORREÇÃO CRÍTICA: Delay de segurança para o "Firewall de Áudio do Android"
            console.log('🎬 [WebSpeechAI] Callback do TTS: Aguardando delay de segurança...');
            
            // 1. PRIMEIRO: Aguardar 200ms para o TTS nativo "aquecer" e iniciar reprodução
            setTimeout(() => {
              console.log('🎬 [WebSpeechAI] Definindo isSpeaking: false APÓS delay de segurança');
              updateState({ isSpeaking: false });
              
              // 2. DEPOIS: Ativar microfone se autoStart estiver habilitado
              if (fullConfig.autoStart) {
                setTimeout(() => {
                  console.log('🎤 [WebSpeechAI] Ativando microfone após delay total de segurança...');
                  startListening();
                }, 200); // Aguardar mais 200ms antes de ativar microfone
              }
            }, 200);
          });
          
          console.log('🙏 [WebSpeechAI] ✅ Saudação automática concluída com sucesso!');
        } catch (error) {
          console.error('❌ [WebSpeechAI] Erro na saudação automática:', error);
          // Resetar estado em caso de erro
          updateState({ isSpeaking: false });
        }
        
        console.log('🙏 [WebSpeechAI] ========== FIM DA SAUDAÇÃO AUTOMÁTICA ==========');
      }, 1000); // 1 segundo de delay para garantir inicialização
      
      return () => clearTimeout(greetingTimer);
    }
  }, [fullConfig.autoStart, state.isConnected, state.isSpeaking, state.isListening, updateState, startListening]);

  /**
   * Executa saudação manual (independente do autoStart)
   */
  const startGreeting = useCallback(async () => {
    if (!state.isConnected) {
      console.warn('⚠️ [WebSpeechAI] Sistema não está conectado para saudação');
      return;
    }

    if (state.isSpeaking || state.isListening) {
      console.warn('⚠️ [WebSpeechAI] Sistema está ocupado (falando ou escutando)');
      return;
    }

    try {
      const greetingMessage = 'A paz esteja contigo, meu filho. Como posso abençoar seu coração hoje?';
      console.log('🙏 [WebSpeechAI] ========== INICIANDO SAUDAÇÃO MANUAL ==========');
      console.log('🙏 [WebSpeechAI] Mensagem:', greetingMessage);
      console.log('🙏 [WebSpeechAI] WebSpeechRef disponível:', !!webSpeechRef.current);
      console.log('🙏 [WebSpeechAI] Função speak disponível:', !!webSpeechRef.current?.speak);
      
      // 🚨 CORREÇÃO CRÍTICA: Definir isSpeaking ANTES do TTS para ativar o vídeo
      console.log('🎬 [WebSpeechAI] Definindo isSpeaking: true ANTES do TTS para ativar vídeo');
      updateState({ 
        isSpeaking: true,
        jesusTranscript: greetingMessage 
      });
      
      // Reproduzir áudio usando TTS nativo com callback
      console.log('🔊 [WebSpeechAI] Chamando falarTexto com callback...');
      const timestamp = new Date().toISOString();
      console.log(`🔊 [WebSpeechAI] Timestamp antes do TTS: ${timestamp}`);
      
      await falarTexto(greetingMessage, () => {
        // 🚨 CORREÇÃO CRÍTICA: Delay de segurança para o "Firewall de Áudio do Android"
        console.log('🎬 [WebSpeechAI] Callback do TTS: Aguardando delay de segurança...');
        
        // 1. PRIMEIRO: Aguardar 200ms para o TTS nativo "aquecer" e iniciar reprodução
        setTimeout(() => {
          console.log('🎬 [WebSpeechAI] Definindo isSpeaking: false APÓS delay de segurança');
          updateState({ isSpeaking: false });
          
          // 2. DEPOIS: Aguardar mais 200ms antes de ativar microfone (total: 400ms)
          setTimeout(() => {
            console.log('🎤 [WebSpeechAI] Ativando microfone após delay total de segurança...');
            startListening();
          }, 200);
        }, 200);
      });
      
      const timestampAfter = new Date().toISOString();
      console.log(`🔊 [WebSpeechAI] Timestamp após o TTS: ${timestampAfter}`);
      console.log('✅ [WebSpeechAI] Saudação reproduzida com sucesso!');
      
      console.log('🙏 [WebSpeechAI] ========== FIM DA SAUDAÇÃO MANUAL ==========');
    } catch (error) {
      console.error('❌ [WebSpeechAI] Erro na saudação manual:', error);
      
      // Resetar estado em caso de erro
      updateState({ isSpeaking: false });
    }
  }, [state.isConnected, state.isSpeaking, state.isListening, updateState, startListening]);

  return {
    // Estado
    ...state,
    
    // Ações principais
    initialize,
    disconnect,
    startGreeting, // Função para saudação manual
    
    // Controles de áudio
    startListening,
    stopListening,
    forceStopListening,
    stopSpeaking,
    speak, // Função speak direta para síntese de voz
    toggleMute,
    
    // Utilitários
    clearTranscripts,
    getSessionStats,
    updatePersona,
    handleUserSpeech, // Adicionar para permitir saudação automática
    testSpeech, // Função de teste para debug Android
    
    // Verificações
    isSupported: WebSpeechManager.isSupported(),
    canSpeak: state.isConnected && !state.isSpeaking,
    canListen: state.isConnected && !state.isListening && !state.isMuted
  };
}