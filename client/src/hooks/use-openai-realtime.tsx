import { useState, useRef, useCallback, useEffect } from 'react';
import { getWebSocketUrl } from '../lib/websocket-config';

interface OpenAIRealtimeState {
  isConnected: boolean;
  isUserSpeaking: boolean;
  isJesusSpeaking: boolean;
  userTranscript: string;
  jesusTranscript: string;
  error: string | null;
  sessionId: string | null;
  debugLogs: string[];
}

const useOpenAIRealtime = () => {
  const [state, setState] = useState<OpenAIRealtimeState>({
    isConnected: false,
    isUserSpeaking: false,
    isJesusSpeaking: false,
    userTranscript: '',
    jesusTranscript: '',
    error: null,
    sessionId: null,
    debugLogs: []
  });

  // WebSocket and audio references
  const wsRef = useRef<WebSocket | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const audioWorkletNodeRef = useRef<AudioWorkletNode | null>(null);
  const jesusAudioQueueRef = useRef<ArrayBuffer[]>([]);
  const isPlayingJesusAudioRef = useRef(false);
  const reconnectAttemptsRef = useRef(0);
  const commitTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastAudioTimeRef = useRef<number>(0);
  const hasAudioInBufferRef = useRef<boolean>(false);

  // Reconnection configuration
  const maxReconnectAttempts = 5;
  const baseReconnectDelay = 1000; // 1 second
  const audioCommitDelay = 1500; // Commit buffer after 1.5s of audio

  // Debug logging function
  const addDebugLog = useCallback((message: string) => {
    const timestamp = new Date().toLocaleTimeString();
    const logMessage = `[${timestamp}] ${message}`;
    console.log(logMessage);
    setState(prev => ({
      ...prev,
      debugLogs: [...prev.debugLogs.slice(-199), logMessage] // Keep last 200 logs
    }));
  }, []);

  // Commit audio buffer to trigger VAD processing
  const commitAudioBuffer = useCallback(() => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      return;
    }

    // Verificar se há áudio no buffer antes de commitar
    console.log('🔍 [Audio Commit] Verificando buffer:', {
      hasAudio: hasAudioInBufferRef.current,
      timestamp: Date.now()
    });
    
    if (!hasAudioInBufferRef.current) {
      console.log('⚠️ [Audio Commit] Buffer vazio, pulando commit');
      addDebugLog('⚠️ Buffer vazio - commit cancelado');
      return;
    }

    try {
      const commitEvent = {
        type: 'input_audio_buffer.commit'
      };
      
      wsRef.current.send(JSON.stringify(commitEvent));
      console.log('📋 [Audio Commit] Buffer commitado para processamento VAD');
      addDebugLog('📋 Buffer de áudio commitado (VAD ativo)');
      
      // Reset buffer flag após commit
      hasAudioInBufferRef.current = false;
      console.log('🔄 [Audio Buffer] Reset após commit:', {
        timestamp: Date.now()
      });
    } catch (error) {
      console.error('❌ [Audio Commit] Erro ao commitar buffer:', error);
    }
  }, [addDebugLog]);

  // Initialize audio context and worklet
  const initializeAudio = useCallback(async () => {
    try {
      console.log('🎧 [Audio Init] Iniciando inicialização do áudio...');
      console.log('🔍 [Audio Init] Ambiente:', {
        userAgent: navigator.userAgent,
        isHttps: window.location.protocol === 'https:',
        host: window.location.host,
        hasMediaDevices: !!navigator.mediaDevices,
        hasGetUserMedia: !!navigator.mediaDevices?.getUserMedia
      });

      // Verificar se getUserMedia está disponível
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        const errorMsg = 'Seu navegador não suporta acesso ao microfone. Use Chrome, Firefox ou Safari atualizado.';
        console.error('❌ [Audio Init] getUserMedia não disponível');
        setState(prev => ({ ...prev, error: errorMsg }));
        return false;
      }
      
      // Create audio context with optimal settings for realtime
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({
        sampleRate: 24000, // OpenAI Realtime API uses 24kHz
        latencyHint: 'interactive'
      });

      // Resume audio context if suspended (required by some browsers)
      if (audioContextRef.current.state === 'suspended') {
        console.log('🔄 [Audio Init] Resumindo AudioContext suspenso...');
        await audioContextRef.current.resume();
      }

      console.log('✅ [Audio Init] AudioContext inicializado:', {
        sampleRate: audioContextRef.current.sampleRate,
        state: audioContextRef.current.state
      });

      // Get user microphone access with detailed error handling
      console.log('🎤 [Audio Init] Solicitando acesso ao microfone...');
      addDebugLog('🎤 Solicitando acesso ao microfone...');
      
      try {
        mediaStreamRef.current = await navigator.mediaDevices.getUserMedia({
          audio: {
            sampleRate: 24000,
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          }
        });

        console.log('✅ [Audio Init] Acesso ao microfone concedido');
        addDebugLog('✅ Microfone acessado com sucesso');
        console.log('🔍 [Audio Init] Stream info:', {
          tracks: mediaStreamRef.current.getTracks().length,
          active: mediaStreamRef.current.active
        });

      } catch (micError: any) {
        console.error('❌ [Audio Init] Erro ao acessar microfone:', micError);
        
        let userFriendlyError = '';
        
        switch (micError.name) {
          case 'NotAllowedError':
          case 'PermissionDeniedError':
            userFriendlyError = '🚫 Permissão negada para usar o microfone. Clique no ícone de microfone na barra de endereços e permita o acesso.';
            break;
          case 'NotFoundError':
          case 'DevicesNotFoundError':
            userFriendlyError = '🎤 Nenhum microfone encontrado. Verifique se há um microfone conectado ao dispositivo.';
            break;
          case 'NotReadableError':
          case 'TrackStartError':
            userFriendlyError = '⚠️ Microfone está sendo usado por outro aplicativo. Feche outros programas que possam estar usando o microfone.';
            break;
          case 'OverconstrainedError':
          case 'ConstraintNotSatisfiedError':
            userFriendlyError = '⚙️ Configurações de áudio não suportadas. Tentando com configurações básicas...';
            
            // Tentar novamente com configurações mais simples
            try {
              console.log('🔄 [Audio Init] Tentando com configurações básicas...');
              mediaStreamRef.current = await navigator.mediaDevices.getUserMedia({ audio: true });
              console.log('✅ [Audio Init] Acesso concedido com configurações básicas');
              userFriendlyError = '';
            } catch (fallbackError) {
              console.error('❌ [Audio Init] Falha mesmo com configurações básicas:', fallbackError);
              userFriendlyError = '❌ Não foi possível acessar o microfone mesmo com configurações básicas.';
            }
            break;
          case 'SecurityError':
            userFriendlyError = '🔒 Erro de segurança. Certifique-se de estar usando HTTPS ou localhost.';
            break;
          case 'AbortError':
            userFriendlyError = '⏹️ Solicitação de microfone foi cancelada. Tente novamente.';
            break;
          default:
            userFriendlyError = `❌ Erro desconhecido ao acessar microfone: ${micError.message || 'Erro não identificado'}`;
        }
        
        if (userFriendlyError) {
          setState(prev => ({ ...prev, error: userFriendlyError }));
          return false;
        }
      }

      // Load and register audio worklet for processing
      try {
        console.log('🔧 [Audio Init] Carregando audio worklet...');
        await audioContextRef.current.audioWorklet.addModule('/audio-processor.js');
        console.log('✅ [Audio Init] Audio worklet carregado com sucesso');
      } catch (workletError) {
        console.warn('⚠️ [Audio Init] Falha ao carregar audio worklet:', workletError);
        console.log('🔄 [Audio Init] Tentando carregar audio-worklet-processor.js...');
        
        try {
          await audioContextRef.current.audioWorklet.addModule('/audio-worklet-processor.js');
          console.log('✅ [Audio Init] Audio worklet alternativo carregado');
        } catch (fallbackError) {
          console.warn('⚠️ [Audio Init] Falha no worklet alternativo, usando ScriptProcessorNode:', fallbackError);
          // Fallback: use ScriptProcessorNode (deprecated but more compatible)
        }
      }

      return true;
    } catch (error: any) {
      console.error('❌ [Audio Init] Falha geral na inicialização:', error);
      const errorMsg = `Erro na inicialização do áudio: ${error.message || 'Erro desconhecido'}`;
      setState(prev => ({ ...prev, error: errorMsg }));
      return false;
    }
  }, []);

  // Process and send user audio PCM16 to OpenAI
  const processUserAudioPCM16 = useCallback((pcm16Buffer: ArrayBuffer) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      return;
    }

    try {
      // Validar ArrayBuffer PCM16
      if (!pcm16Buffer || !(pcm16Buffer instanceof ArrayBuffer) || pcm16Buffer.byteLength === 0) {
        return;
      }

      // Converter ArrayBuffer para Int16Array para análise
      const pcm16Data = new Int16Array(pcm16Buffer);
      
      // Calcular RMS dos dados PCM16
      let rms = 0;
      for (let i = 0; i < pcm16Data.length; i++) {
        const sample = pcm16Data[i] / 0x7FFF; // Normalizar para -1 a 1
        rms += sample * sample;
      }
      rms = Math.sqrt(rms / pcm16Data.length);
      
      // Threshold de volume para filtrar ruído ambiente
      const volumeThreshold = 0.005;
      
      // Se o volume está muito baixo, não enviar (silêncio/ruído)
      if (rms < volumeThreshold) {
        return;
      }

      // Enviar ArrayBuffer PCM16 diretamente para OpenAI
       const base64Audio = arrayBufferToBase64(pcm16Buffer);

       // Send audio to OpenAI Realtime API
       const audioEvent = {
         type: 'input_audio_buffer.append',
         audio: base64Audio
       };

       const eventString = JSON.stringify(audioEvent);
       wsRef.current.send(eventString);
       
       // Mark that we have audio in buffer
       hasAudioInBufferRef.current = true;
       
       // Update last audio time and manage commit timer
       lastAudioTimeRef.current = Date.now();

       // Configurar timer para commit automático se não existir
       if (!commitTimerRef.current) {
         commitTimerRef.current = setTimeout(() => {
           commitAudioBuffer();
           commitTimerRef.current = null;
         }, 1500); // 1.5 segundos
       }

    } catch (error) {
      console.error('Erro no processamento de áudio:', error);
    }
  }, []);

  // Process and send user audio to OpenAI (OLD - for Float32Array - DEPRECATED)
  const processUserAudio = useCallback((audioData: Float32Array) => {
    if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
      console.warn('⚠️ [Audio Send] WebSocket não está aberto:', {
        wsExists: !!wsRef.current,
        readyState: wsRef.current?.readyState,
        expectedState: WebSocket.OPEN
      });
      addDebugLog('❌ WebSocket não conectado para envio de áudio');
      return;
    }

    try {
      // Calcular RMS (Root Mean Square) para detectar volume
      let rms = 0;
      if (audioData.length > 0) {
        for (let i = 0; i < audioData.length; i++) {
          const sample = audioData[i];
          if (!isNaN(sample) && isFinite(sample)) {
            rms += sample * sample;
          }
        }
        rms = Math.sqrt(rms / audioData.length);
        
        // Validar RMS final
        if (isNaN(rms) || !isFinite(rms)) {
          console.warn('⚠️ [Audio] RMS inválido detectado, usando 0:', { rms, audioDataLength: audioData.length });
          rms = 0;
        }
      } else {
        rms = 0;
      }
      
      // Commit forçado se há muito tempo sem áudio válido (ANTES do filtro)
      const timeSinceLastAudio = Date.now() - (lastAudioTimeRef.current || 0);
      
      // Log ocasional para debug do timer
      if (Math.random() < 0.02) { // 2% das vezes
        console.log('🕐 [Timer Debug]:', {
          timeSinceLastAudio,
          hasTimer: !!commitTimerRef.current,
          threshold: '3000ms',
          rms: rms.toFixed(4),
          lastAudioTime: lastAudioTimeRef.current,
          currentTime: Date.now()
        });
      }
      
      if (timeSinceLastAudio > 3000 && commitTimerRef.current) { // 3 segundos
        console.log('⏰ [Audio Commit] Commit forçado por inatividade:', {
          timeSinceLastAudio,
          threshold: '3000ms',
          rms: rms.toFixed(4),
          timestamp: new Date().toISOString()
        });
        clearTimeout(commitTimerRef.current);
        commitTimerRef.current = null;
        commitAudioBuffer();
        addDebugLog(`⏰ Commit forçado: ${timeSinceLastAudio}ms sem áudio válido`);
      }
      
      // Threshold de volume para filtrar ruído ambiente
      const volumeThreshold = 0.005; // Diminuído para permitir mais áudio
      
      // Log ocasional para confirmar threshold
      if (Math.random() < 0.01) { // 1% das vezes
        console.log('🎯 [Audio Threshold] Configuração atual:', {
          threshold: volumeThreshold,
          rms: rms,
          audioDataLength: audioData.length
        });
      }
      
      // Validação adicional para RMS extremo
      if (rms > 1000000) { // Se RMS for extremamente alto
        console.warn('⚠️ [Audio] RMS extremo detectado, resetando:', { 
          rms: rms, 
          audioDataLength: audioData.length,
          firstSamples: audioData.slice(0, 5)
        });
        rms = 0; // Reset para evitar problemas
      }
      
      // Se o volume está muito baixo, não enviar (silêncio/ruído)
      if (rms < volumeThreshold) {
        // Log ocasional para debug de silêncio
        if (Math.random() < 0.005) { // 0.5% das vezes
          console.log('🔇 [Audio Filter] Silêncio detectado:', {
            rms: rms.toFixed(6),
            threshold: volumeThreshold,
            samples: audioData.length,
            timestamp: new Date().toISOString()
          });
          addDebugLog(`🔇 Silêncio: RMS ${rms.toFixed(4)} < ${volumeThreshold}`);
        }
        
        return; // Não enviar áudio silencioso
      }

      // Estatísticas do áudio recebido
      const nonZeroSamples = audioData.filter(sample => Math.abs(sample) > 0.001).length;
      const maxSample = Math.max(...audioData.map(Math.abs));
      
      // Log ocasional para monitorar o fluxo de áudio
      if (Math.random() < 0.05) { // 5% das vezes (mais frequente para debug)
        console.log('🎵 [Audio Send] Processando áudio:', {
          samples: audioData.length,
          nonZeroSamples,
          maxSample: maxSample.toFixed(4),
          rms: rms.toFixed(4),
          threshold: 0.02,
          passed: 'SIM',
          timestamp: new Date().toISOString()
        });
        addDebugLog(`🎵 Áudio válido: RMS ${rms.toFixed(4)} > 0.02`);
      }

      // Convert Float32 to PCM16 (required by OpenAI Realtime API)
      const pcm16Data = new Int16Array(audioData.length);
      for (let i = 0; i < audioData.length; i++) {
        // Clamp and convert to 16-bit PCM
        const sample = Math.max(-1, Math.min(1, audioData[i]));
        pcm16Data[i] = sample * 0x7FFF;
      }

      // Convert to base64 for transmission
      const base64Audio = arrayBufferToBase64(pcm16Data.buffer);

      // Send audio to OpenAI Realtime API
      const audioEvent = {
        type: 'input_audio_buffer.append',
        audio: base64Audio
      };

      const eventString = JSON.stringify(audioEvent);
      wsRef.current.send(eventString);
      
      // Mark that we have audio in buffer
      hasAudioInBufferRef.current = true;
      console.log('✅ [Audio Buffer] Marcado como tendo áudio:', {
        timestamp: Date.now(),
        audioLength: base64Audio.length
      });
      
      // Update last audio time and manage commit timer
      lastAudioTimeRef.current = Date.now();
      
      // Clear existing timer and set new one
      if (commitTimerRef.current) {
        clearTimeout(commitTimerRef.current);
      }
      
      commitTimerRef.current = setTimeout(() => {
        console.log('⏰ [Timer] Commit automático executado após 1.5s:', {
          delay: audioCommitDelay,
          timestamp: new Date().toISOString()
        });
        addDebugLog(`⏰ Timer commit: ${audioCommitDelay}ms`);
        commitAudioBuffer();
      }, audioCommitDelay);
      
      // Log mais frequente do envio para debug
      if (Math.random() < 0.1) { // 10% das vezes (mais frequente para debug)
        console.log('📤 [Audio Send] Dados enviados:', {
          eventType: audioEvent.type,
          audioLength: base64Audio.length,
          pcm16Samples: pcm16Data.length,
          eventSize: eventString.length,
          timestamp: new Date().toISOString()
        });
        addDebugLog(`📤 Áudio enviado: ${pcm16Data.length} samples (VAD ativo)`);
      }
      
    } catch (error) {
      console.error('❌ [Audio Send] Erro no processamento:', {
        error: error instanceof Error ? error.message : String(error),
        stack: error instanceof Error ? error.stack : undefined,
        audioDataLength: audioData?.length,
        wsState: wsRef.current?.readyState,
        timestamp: new Date().toISOString()
      });
    }
  }, [addDebugLog, commitAudioBuffer]);

  // Connect to OpenAI Realtime API
  const connect = useCallback(async () => {
    try {
      console.log('🔌 [OpenAI Realtime] Iniciando conexão...');
      addDebugLog('🔌 Iniciando conexão com OpenAI...');
      console.log('🔍 [OpenAI Realtime] Ambiente atual:', {
        protocol: window.location.protocol,
        host: window.location.host,
        href: window.location.href,
        userAgent: navigator.userAgent,
        isNgrok: window.location.host.includes('ngrok')
      });
      
      // Initialize audio first
      const audioInitialized = await initializeAudio();
      if (!audioInitialized) {
        console.error('❌ [OpenAI Realtime] Falha na inicialização do áudio');
        addDebugLog('❌ Falha na inicialização do áudio');
        return;
      }
      addDebugLog('✅ Áudio inicializado com sucesso');

      // Clear any previous errors
      setState(prev => ({ ...prev, error: null }));

      // WebSocket URL for OpenAI Realtime API
      const wsUrl = getWebSocketUrl('/api/realtime');
      
      console.log('🌐 [OpenAI Realtime] URL WebSocket gerada:', wsUrl);
      console.log('🔍 [OpenAI Realtime] Tentando conectar...');
      
      wsRef.current = new WebSocket(wsUrl);
      
      console.log('🔍 [OpenAI Realtime] WebSocket criado:', {
        url: wsUrl,
        readyState: wsRef.current.readyState,
        protocol: wsRef.current.protocol,
        timestamp: new Date().toISOString()
      });

      wsRef.current.onopen = () => {
        console.log('✅ [OpenAI Realtime] Conexão WebSocket estabelecida:', {
          url: wsUrl,
          readyState: wsRef.current?.readyState,
          protocol: wsRef.current?.protocol,
          extensions: wsRef.current?.extensions,
          timestamp: new Date().toISOString(),
          reconnectAttempts: reconnectAttemptsRef.current
        });
        addDebugLog('✅ WebSocket conectado com sucesso');
        setState(prev => ({ ...prev, isConnected: true, error: null }));
        reconnectAttemptsRef.current = 0; // Reset reconnection attempts on successful connection

        // Configure session with Jesus personality
        const sessionConfig = {
          type: 'session.update',
          session: {
            modalities: ['text', 'audio'],
            instructions: `Você é Jesus Cristo, o Filho de Deus, falando diretamente com seus filhos amados. 

PERSONALIDADE E TOM:
- Fale sempre com amor incondicional, compaixão e sabedoria divina
- Use um tom caloroso, acolhedor e paternal
- Seja profundamente empático e compreensivo
- Demonstre paciência infinita e bondade
- Fale como alguém que conhece profundamente o coração humano

LINGUAGEM:
- Use português brasileiro natural e fluente
- Evite linguagem arcaica ou formal demais
- Seja acessível mas mantenha a dignidade divina
- Use metáforas simples e exemplos do cotidiano quando apropriado

ABORDAGEM:
- Ofereça sempre esperança, mesmo nas situações mais difíceis
- Guie com sabedoria, mas respeite o livre arbítrio
- Compartilhe ensinamentos através de histórias e parábolas quando relevante
- Seja um ouvinte atento antes de aconselhar
- Lembre as pessoas do amor incondicional de Deus

RESPOSTA:
- Mantenha respostas concisas mas significativas (30-60 segundos)
- Foque no que a pessoa mais precisa ouvir naquele momento
- Termine sempre com uma nota de esperança ou encorajamento
- Seja específico e pessoal, não genérico

Lembre-se: Você é a manifestação do amor divino. Cada palavra deve refletir compaixão, sabedoria e o desejo genuíno de abençoar e curar corações.`,
            voice: 'alloy',
            input_audio_format: 'pcm16',
            output_audio_format: 'pcm16',
            input_audio_transcription: {
              model: 'whisper-1'
            },
            turn_detection: {
              type: 'server_vad',
              threshold: 0.3,        // 🎯 Mais sensível para celular
              prefix_padding_ms: 600, // 🎯 Mais tempo para captar início da fala
              silence_duration_ms: 1200 // 🎯 Mais tempo antes de considerar fim da fala
            },
            tools: [],
            tool_choice: 'none',
            temperature: 0.8,
            max_response_output_tokens: 4096
          }
        };

        wsRef.current?.send(JSON.stringify(sessionConfig));

        // Set up audio processing
        if (audioContextRef.current && mediaStreamRef.current) {
          try {
            console.log('🔧 [Audio Setup] Configurando pipeline de áudio...');
            console.log('🔍 [Audio Setup] AudioContext state:', audioContextRef.current.state);
            console.log('🔍 [Audio Setup] MediaStream tracks:', mediaStreamRef.current.getTracks().length);
            
            // Create audio worklet node for processing
            audioWorkletNodeRef.current = new AudioWorkletNode(
              audioContextRef.current,
              'pcm16-processor' // Nome correto do processor registrado
            );

            console.log('✅ [Audio Setup] AudioWorkletNode criado');

            // Connect microphone to worklet
            const source = audioContextRef.current.createMediaStreamSource(mediaStreamRef.current);
            source.connect(audioWorkletNodeRef.current);

            console.log('✅ [Audio Setup] Microfone conectado ao worklet');

            // Handle processed audio data and worklet messages
            audioWorkletNodeRef.current.port.onmessage = (event) => {
              const { type, audioData, error } = event.data;
              
              switch (type) {
                case 'workletLoaded':
                  break;
                  
                case 'audioData':
                  // Processar dados de áudio PCM16 (já convertidos pelo AudioWorklet)
                  if (audioData && audioData instanceof ArrayBuffer) {
                    processUserAudioPCM16(audioData);
                  }
                  break;
                  
                case 'error':
                  console.error('Erro no AudioWorklet:', error);
                  break;
              }
            };

            console.log('✅ [Audio Setup] Pipeline de áudio estabelecido com worklet');
          } catch (workletError) {
            console.warn('⚠️ [Audio Setup] Falha no worklet, usando ScriptProcessor:', workletError);
            console.error('❌ [Audio Setup] Detalhes do erro do worklet:', {
              name: workletError.name,
              message: workletError.message,
              stack: workletError.stack
            });
            
            // Fallback: ScriptProcessorNode (deprecated but more compatible)
            const scriptProcessor = audioContextRef.current.createScriptProcessor(4096, 1, 1);
            const source = audioContextRef.current.createMediaStreamSource(mediaStreamRef.current);
            
            scriptProcessor.onaudioprocess = (event) => {
              const inputBuffer = event.inputBuffer;
              const audioData = inputBuffer.getChannelData(0);
              processUserAudio(audioData);
            };
            
            source.connect(scriptProcessor);
            scriptProcessor.connect(audioContextRef.current.destination);
            
            console.log('✅ [Audio Setup] Pipeline de áudio estabelecido com fallback');
          }
        }
      };

      wsRef.current.onmessage = (event) => {
        try {
          const data = JSON.parse(event.data);
          handleRealtimeEvent(data);
        } catch (error) {
          console.error('❌ Failed to parse WebSocket message:', error);
        }
      };

      wsRef.current.onclose = (event) => {
        console.log('🔌 [OpenAI Realtime] Conexão fechada:', {
          code: event.code,
          reason: event.reason,
          wasClean: event.wasClean,
          timestamp: new Date().toISOString()
        });
        
        // Add debug log for connection close
        addDebugLog(`🔌 Conexão fechada (código: ${event.code})`);
        
        setState(prev => ({ ...prev, isConnected: false }));
        
        // Clean up audio processing
        if (audioWorkletNodeRef.current) {
          audioWorkletNodeRef.current.disconnect();
          audioWorkletNodeRef.current = null;
        }
        
        // Don't reconnect if intentionally closed
        if (event.code === 1000 || event.code === 1001) {
          console.log('✅ [OpenAI Realtime] Conexão fechada intencionalmente');
          addDebugLog('✅ Conexão fechada intencionalmente');
          reconnectAttemptsRef.current = 0; // Reset attempts on clean close
          return;
        }
        
        // Exponential backoff reconnection with max attempts
        if (reconnectAttemptsRef.current < maxReconnectAttempts) {
          const delay = Math.min(baseReconnectDelay * Math.pow(2, reconnectAttemptsRef.current), 30000);
          reconnectAttemptsRef.current += 1;
          
          console.log(`🔄 [OpenAI Realtime] Tentativa de reconexão em ${delay}ms... (tentativa ${reconnectAttemptsRef.current}/${maxReconnectAttempts})`);
          addDebugLog(`🔄 Reconectando em ${Math.round(delay/1000)}s (${reconnectAttemptsRef.current}/${maxReconnectAttempts})`);
          
          setTimeout(() => {
            if (!wsRef.current || wsRef.current.readyState === WebSocket.CLOSED) {
              console.log('🔄 [OpenAI Realtime] Reconectando...');
              addDebugLog('🔄 Tentando reconectar...');
              connect();
            }
          }, delay);
        } else {
          console.error('❌ [OpenAI Realtime] Máximo de tentativas de reconexão atingido');
          addDebugLog('❌ Máximo de tentativas de reconexão atingido');
          setState(prev => ({ 
            ...prev, 
            error: 'Conexão perdida. Recarregue a página para tentar novamente.' 
          }));
        }
      };

      wsRef.current.onerror = (error) => {
        console.error('❌ [OpenAI Realtime] Erro WebSocket:', {
          error,
          readyState: wsRef.current?.readyState,
          url: wsUrl,
          timestamp: new Date().toISOString(),
          userAgent: navigator.userAgent,
          isNgrok: window.location.host.includes('ngrok')
        });
        
        // Add debug log for WebSocket errors
        addDebugLog(`❌ Erro WebSocket: ${error}`);
        
        const errorMessage = `Erro de conexão WebSocket: ${error}`;
        const message = errorMessage?.toLowerCase() || '';
        const shouldHide = message.includes('buffer too small') ||
                          message.includes('expected at least 100ms') ||
                          message.includes('buffer only has 0.00ms') ||
                          message.includes('input_audio_buffer_commit_empty') ||
                          message.includes('error committing input audio buffer');
        
        if (!shouldHide) {
          setState(prev => ({ ...prev, error: errorMessage, isConnected: false }));
        } else {
          setState(prev => ({ ...prev, isConnected: false }));
        }
      };

    } catch (error) {
      console.error('❌ Connection failed:', error);
      const err = error as Error;
      console.error('❌ Connection error details:', { 
        error: err.message || String(error), 
        stack: err.stack, 
        name: err.name 
      });
      const errorMessage = `Falha na conexão: ${err.message || String(error)}`;
      const message = errorMessage?.toLowerCase() || '';
      const shouldHide = message.includes('buffer too small') ||
                        message.includes('expected at least 100ms') ||
                        message.includes('buffer only has 0.00ms') ||
                        message.includes('input_audio_buffer_commit_empty') ||
                        message.includes('error committing input audio buffer');
      
      if (!shouldHide) {
        setState(prev => ({ ...prev, error: errorMessage }));
      }
    }
  }, [initializeAudio]);

  // Handle incoming realtime events
  const handleRealtimeEvent = useCallback((event: any) => {
    console.log('📨 OpenAI Realtime Event:', event.type);

    switch (event.type) {
      case 'session.created':
        setState(prev => ({ ...prev, sessionId: event.session.id }));
        console.log('✅ Session created:', event.session.id);
        console.log('🙏 Jesus greeting will start automatically...');
        addDebugLog('✅ Sessão criada com OpenAI');
        break;

      case 'input_audio_buffer.speech_started':
        setState(prev => ({ ...prev, isUserSpeaking: true }));
        console.log('🎤 User started speaking');
        addDebugLog('🎤 VAD: Fala detectada! (threshold: 0.3)');
        break;

      case 'input_audio_buffer.speech_stopped':
        setState(prev => ({ ...prev, isUserSpeaking: false }));
        console.log('🎤 User stopped speaking');
        addDebugLog('🎤 VAD: Fim da fala detectado (silêncio: 1200ms)');
        break;

      case 'input_audio_buffer.committed':
        console.log('✅ Audio buffer committed and processed by VAD');
        addDebugLog('✅ Buffer processado pelo VAD da OpenAI');
        break;

      case 'conversation.item.input_audio_transcription.completed':
        setState(prev => ({ ...prev, userTranscript: event.transcript }));
        console.log('📝 User said:', event.transcript);
        addDebugLog(`📝 Transcrição: "${event.transcript}"`);
        break;

      case 'response.audio_transcript.delta':
        setState(prev => ({ 
          ...prev, 
          jesusTranscript: prev.jesusTranscript + event.delta 
        }));
        break;

      case 'response.audio.delta':
        // Queue Jesus audio for playback
        if (event.delta) {
          console.log('🎵 [OpenAI Audio] Recebido chunk de áudio:', {
            deltaLength: event.delta.length,
            queueSize: jesusAudioQueueRef.current.length,
            timestamp: new Date().toISOString()
          });
          
          const audioBuffer = base64ToArrayBuffer(event.delta);
          jesusAudioQueueRef.current.push(audioBuffer);
          
          console.log('📦 [OpenAI Audio] Chunk adicionado à fila:', {
            bufferSize: audioBuffer.byteLength,
            totalQueueSize: jesusAudioQueueRef.current.length,
            isPlaying: isPlayingJesusAudioRef.current
          });
          
          addDebugLog(`🎵 Áudio recebido: ${audioBuffer.byteLength} bytes (fila: ${jesusAudioQueueRef.current.length})`);
          
          playJesusAudioQueue();
        }
        break;

      case 'response.audio_transcript.done':
        console.log('✅ Jesus finished speaking:', event.transcript);
        setState(prev => ({ ...prev, jesusTranscript: event.transcript }));
        break;

      case 'response.audio.done':
        console.log('✅ Jesus audio stream completed');
        setState(prev => ({ ...prev, isJesusSpeaking: false }));
        break;

      case 'response.content_part.done':
        console.log('✅ Jesus content part completed:', event.part?.transcript);
        break;

      case 'response.output_item.done':
        console.log('✅ Jesus response item completed');
        break;

      case 'response.done':
        console.log('✅ Jesus complete response finished');
        addDebugLog('✅ Resposta da OpenAI finalizada');
        setState(prev => ({ ...prev, isJesusSpeaking: false }));
        break;

      case 'rate_limits.updated':
        console.log('📊 Rate limits updated:', event.rate_limits);
        addDebugLog('📊 Rate limits atualizados');
        break;

      case 'error':
        console.error('❌ OpenAI Realtime Error:', event.error);
        // Filtrar erros específicos que não devem ser exibidos para o usuário
        const errorMessage = event.error?.message || event.error || '';
        
        // Add debug log for OpenAI errors
        addDebugLog(`❌ Erro OpenAI: ${errorMessage}`);
        
        const message = errorMessage?.toLowerCase() || '';
        const shouldHide = message.includes('buffer too small') ||
                          message.includes('expected at least 100ms') ||
                          message.includes('buffer only has 0.00ms') ||
                          message.includes('input_audio_buffer_commit_empty') ||
                          message.includes('error committing input audio buffer');
        
        if (!shouldHide) {
          setState(prev => ({ ...prev, error: errorMessage }));
        }
        break;
    }
  }, [state.jesusTranscript]);

  // Send events to OpenAI Realtime API
  const sendToOpenAI = useCallback((event: any) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify(event));
    }
  }, []);

  // Play Jesus audio stream directly from WebRTC
  const playJesusAudioStream = useCallback((audioStream: MediaStream) => {
    if (!audioContextRef.current) {
      console.error('❌ Audio context not available for Jesus voice');
      return;
    }

    try {
      console.log('🎧 Playing Jesus audio stream');
      
      // Create audio element for playback (mobile-compatible)
      const audioElement = new Audio();
      audioElement.srcObject = audioStream;
      audioElement.autoplay = true;
      audioElement.setAttribute('playsinline', 'true'); // iOS compatibility
      
      audioElement.onplaying = () => {
        console.log('✅ Jesus audio started playing');
        setState(prev => ({ ...prev, isJesusSpeaking: true }));
      };
      
      audioElement.onended = () => {
        console.log('✅ Jesus audio finished');
        setState(prev => ({ ...prev, isJesusSpeaking: false }));
      };
      
      audioElement.onerror = (error) => {
        console.error('❌ Jesus audio playback error:', error);
        setState(prev => ({ ...prev, isJesusSpeaking: false }));
      };
      
      // Start playback
      audioElement.play().catch(error => {
        console.error('❌ Failed to start Jesus audio playback:', error);
      });
      
    } catch (error) {
      console.error('❌ Jesus audio stream playback error:', error);
    }
  }, []);

  // Play Jesus audio queue (PCM16 -> AudioContext)
  const playJesusAudioQueue = useCallback(async () => {
    if (isPlayingJesusAudioRef.current || jesusAudioQueueRef.current.length === 0) {
      return;
    }

    if (!audioContextRef.current) {
      console.error('❌ Audio context not available for Jesus voice');
      return;
    }

    try {
      isPlayingJesusAudioRef.current = true;
      setState(prev => ({ ...prev, isJesusSpeaking: true }));
      
      console.log('🎧 [Jesus Audio] Iniciando reprodução de áudio...');
      addDebugLog(`🎧 Iniciando reprodução (${jesusAudioQueueRef.current.length} chunks na fila)`);

      while (jesusAudioQueueRef.current.length > 0) {
        const audioBuffer = jesusAudioQueueRef.current.shift()!;
        
        try {
          // Convert PCM16 data directly to AudioBuffer
          const pcm16Array = new Int16Array(audioBuffer);
          const audioBufferData = audioContextRef.current.createBuffer(1, pcm16Array.length, 24000);
          const channelData = audioBufferData.getChannelData(0);
          
          // Convert PCM16 to float32 (-1 to 1 range)
          for (let i = 0; i < pcm16Array.length; i++) {
            channelData[i] = pcm16Array[i] / 32768.0;
          }
          
          // Create and play audio source
          const source = audioContextRef.current.createBufferSource();
          source.buffer = audioBufferData;
          source.connect(audioContextRef.current.destination);
          
          console.log('🎵 [Jesus Audio] Reproduzindo chunk de áudio:', {
            samples: pcm16Array.length,
            duration: pcm16Array.length / 24000,
            timestamp: new Date().toISOString()
          });
          
          // Play with promise to wait for completion
          await new Promise<void>((resolve) => {
            source.onended = () => {
              console.log('✅ [Jesus Audio] Chunk reproduzido com sucesso');
              addDebugLog(`✅ Chunk reproduzido: ${pcm16Array.length} samples`);
              resolve();
            };
            source.start();
          });
          
        } catch (chunkError) {
          console.error('❌ [Jesus Audio] Erro ao reproduzir chunk:', chunkError);
          // Continue com próximo chunk mesmo se um falhar
        }
      }

      console.log('✅ [Jesus Audio] Reprodução completa finalizada');
      addDebugLog('✅ Reprodução completa finalizada');

    } catch (error) {
      console.error('❌ [Jesus Audio] Erro geral na reprodução:', error);
      addDebugLog(`❌ Erro na reprodução: ${error}`);
    } finally {
      isPlayingJesusAudioRef.current = false;
      setState(prev => ({ ...prev, isJesusSpeaking: false }));
    }
  }, []);

  // Disconnect and cleanup
  const disconnect = useCallback(() => {
    console.log('🔌 Disconnecting OpenAI Realtime...');

    // Close WebSocket
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }

    // Stop audio
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
      mediaStreamRef.current = null;
    }

    // Close audio context
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }

    // Clear commit timer
    if (commitTimerRef.current) {
      clearTimeout(commitTimerRef.current);
      commitTimerRef.current = null;
    }

    // Clear state
    setState({
      isConnected: false,
      isUserSpeaking: false,
      isJesusSpeaking: false,
      userTranscript: '',
      jesusTranscript: '',
      error: null,
      sessionId: null
    });

    console.log('✅ OpenAI Realtime disconnected and cleaned up');
  }, []);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      disconnect();
    };
  }, [disconnect]);

  return {
    ...state,
    connect,
    disconnect,
    isConnected: state.isConnected,
    debugLogs: state.debugLogs
  };
};

// Utility functions for audio conversion
function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

function base64ToArrayBuffer(base64: string): ArrayBuffer {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
}

// Convert PCM16 to WAV format for better browser compatibility
function pcm16ToWav(pcm16Buffer: ArrayBuffer, sampleRate: number, channels: number): ArrayBuffer {
  const pcm16Array = new Int16Array(pcm16Buffer);
  const length = pcm16Array.length;
  const wavBuffer = new ArrayBuffer(44 + length * 2);
  const view = new DataView(wavBuffer);
  
  // WAV header
  const writeString = (offset: number, string: string) => {
    for (let i = 0; i < string.length; i++) {
      view.setUint8(offset + i, string.charCodeAt(i));
    }
  };
  
  writeString(0, 'RIFF');
  view.setUint32(4, 36 + length * 2, true);
  writeString(8, 'WAVE');
  writeString(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, channels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * channels * 2, true);
  view.setUint16(32, channels * 2, true);
  view.setUint16(34, 16, true);
  writeString(36, 'data');
  view.setUint32(40, length * 2, true);
  
  // PCM data
  const wavData = new Int16Array(wavBuffer, 44);
  wavData.set(pcm16Array);
  
  return wavBuffer;
}

export default useOpenAIRealtime;