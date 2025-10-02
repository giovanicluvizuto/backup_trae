import { useState, useEffect, useRef, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";

interface WebRTCAudioOptions {
  onTranscript?: (text: string) => void;
  onError?: (error: string) => void;
  onConnectionChange?: (connected: boolean) => void;
  onAudioLevel?: (level: number) => void;
}

interface RTCDataChannelMessage {
  type: 'voice_message' | 'text_message' | 'audio_data' | 'emotion_analysis';
  payload: any;
}

export function useWebRTCAudio(options: WebRTCAudioOptions = {}) {
  const [isConnected, setIsConnected] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [connectionState, setConnectionState] = useState<RTCPeerConnectionState>('new');
  const [audioLevel, setAudioLevel] = useState(0);
  
  const peerConnectionRef = useRef<RTCPeerConnection | null>(null);
  const dataChannelRef = useRef<RTCDataChannel | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const { toast } = useToast();

  // 🔧 Inicializar WebRTC peer connection
  const initializePeerConnection = useCallback(async () => {
    console.log('🚀 Inicializando WebRTC para áudio mobile...');
    
    try {
      // Configuração STUN para NAT traversal
      const configuration: RTCConfiguration = {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
          { urls: 'stun:stun.relay.metered.ca:80' }
        ],
        iceCandidatePoolSize: 10,
      };

      const peerConnection = new RTCPeerConnection(configuration);
      peerConnectionRef.current = peerConnection;

      // 📡 Monitorar estado da conexão
      peerConnection.onconnectionstatechange = () => {
        const state = peerConnection.connectionState;
        console.log(`🔗 WebRTC Connection State: ${state}`);
        setConnectionState(state);
        
        const connected = state === 'connected';
        setIsConnected(connected);
        options.onConnectionChange?.(connected);
        
        if (connected) {
          console.log('✅ WebRTC connection established successfully');
          toast({
            title: "✅ Conexão WebRTC Ativa",
            description: "Streaming de áudio mobile otimizado",
          });
        } else if (state === 'failed' || state === 'disconnected') {
          console.log('❌ WebRTC connection failed/disconnected');
          toast({
            title: "❌ Conexão WebRTC Perdida",
            description: "Tentando reconectar...",
            variant: "destructive",
          });
          // Auto-reconect logic pode ser adicionada aqui
        }
      };

      // 📨 Data Channel para comunicação bidirecional
      const dataChannel = peerConnection.createDataChannel('audio-stream', {
        ordered: true,
        maxRetransmits: 3
      });
      dataChannelRef.current = dataChannel;

      dataChannel.onopen = () => {
        console.log('📨 WebRTC Data Channel opened');
      };

      dataChannel.onmessage = (event) => {
        try {
          const message: RTCDataChannelMessage = JSON.parse(event.data);
          console.log(`📨 Received WebRTC message: ${message.type}`);
          
          // Processar resposta de transcrição
          if (message.type === 'voice_message' && message.payload.transcript) {
            options.onTranscript?.(message.payload.transcript);
          }
        } catch (error) {
          console.error('❌ Error parsing WebRTC message:', error);
        }
      };

      dataChannel.onerror = (error) => {
        console.error('❌ WebRTC Data Channel error:', error);
        options.onError?.('Erro no canal de dados WebRTC');
      };

      // 🎤 Configurar stream de áudio
      await setupAudioStream(peerConnection);
      
      setIsInitialized(true);
      return true;

    } catch (error) {
      console.error('❌ Error initializing WebRTC:', error);
      options.onError?.('Falha ao inicializar WebRTC');
      return false;
    }
  }, [toast, options]);

  // 🎤 Configurar stream de áudio com microfone
  const setupAudioStream = async (peerConnection: RTCPeerConnection) => {
    try {
      console.log('🎤 Setting up audio stream...');
      
      // Solicitar permissão do microfone
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          sampleRate: 48000,
          channelCount: 1
        },
        video: false
      });

      mediaStreamRef.current = stream;
      console.log('✅ Audio stream acquired');

      // Adicionar track ao peer connection
      stream.getTracks().forEach(track => {
        console.log(`📡 Adding audio track: ${track.kind}`);
        peerConnection.addTrack(track, stream);
      });

      // 📊 Configurar análise de nível de áudio
      setupAudioAnalyzer(stream);

      return true;
    } catch (error) {
      console.error('❌ Error setting up audio stream:', error);
      throw error;
    }
  };

  // 📊 Analisador de nível de áudio
  const setupAudioAnalyzer = (stream: MediaStream) => {
    try {
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      const audioContext = new AudioContextClass();
      audioContextRef.current = audioContext;

      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 2048; // CORREÇÃO ANDROID: Aumentado de 256 para 2048
      analyser.minDecibels = -100; // CORREÇÃO ANDROID: Ultra-sensível
      analyser.maxDecibels = 0;
      analyser.smoothingTimeConstant = 0; // CORREÇÃO ANDROID: Sem suavização
      analyserRef.current = analyser;
      
      console.log("✅ [WebRTC ANDROID FIX] Analyser configurado:", {
        fftSize: analyser.fftSize,
        minDecibels: analyser.minDecibels,
        maxDecibels: analyser.maxDecibels,
        smoothingTimeConstant: analyser.smoothingTimeConstant
      });

      const source = audioContext.createMediaStreamSource(stream);
      source.connect(analyser);

      // Função para monitorar nível de áudio
      const monitorAudioLevel = () => {
        if (!analyser) return;

        const dataArray = new Uint8Array(analyser.frequencyBinCount);
        analyser.getByteFrequencyData(dataArray);

        // Calcular nível médio
        const average = dataArray.reduce((sum, value) => sum + value, 0) / dataArray.length;
        const level = Math.round((average / 255) * 100);
        
        setAudioLevel(level);
        options.onAudioLevel?.(level);

        animationFrameRef.current = requestAnimationFrame(monitorAudioLevel);
      };

      monitorAudioLevel();
      console.log('📊 Audio level monitoring active');

    } catch (error) {
      console.error('❌ Error setting up audio analyzer:', error);
    }
  };

  // 🎙️ Iniciar gravação/transmissão de áudio
  const startListening = useCallback(async () => {
    if (!isInitialized || !mediaStreamRef.current) {
      console.log('⚠️ WebRTC not initialized, initializing first...');
      const initialized = await initializePeerConnection();
      if (!initialized) {
        options.onError?.('Falha ao inicializar WebRTC');
        return false;
      }
    }

    try {
      console.log('🎙️ Starting WebRTC audio listening...');
      
      // Criar MediaRecorder para capturar áudio
      const mediaRecorder = new MediaRecorder(mediaStreamRef.current!, {
        mimeType: 'audio/webm;codecs=opus'
      });
      mediaRecorderRef.current = mediaRecorder;

      audioChunksRef.current = [];

      mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
          console.log(`🎤 Audio chunk captured: ${event.data.size} bytes`);
        }
      };

      mediaRecorder.onstop = async () => {
        console.log('🛑 MediaRecorder stopped, processing audio...');
        
        if (audioChunksRef.current.length === 0) {
          console.warn('⚠️ No audio data captured');
          return;
        }

        // Combinar chunks e converter para base64
        const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
        const reader = new FileReader();
        
        reader.onload = async () => {
          if (typeof reader.result === 'string') {
            const base64Audio = reader.result.split(',')[1];
            
            try {
              // 🚀 QUICK PATH: HTTP Fallback (bypassing broken WebRTC DataChannel)
              console.log('📤 Sending audio via HTTP fallback...');
              
              const response = await fetch('/api/webrtc/audio-data', {
                method: 'POST',
                headers: {
                  'Content-Type': 'application/json',
                },
                body: JSON.stringify({
                  audioData: base64Audio,
                  sessionId: `session-${Date.now()}`,
                  mimeType: 'audio/webm'
                })
              });
              
              if (response.ok) {
                const result = await response.json();
                console.log('✅ Audio processed successfully:', result.transcript);
                
                // Trigger transcript callback
                options.onTranscript?.(result.transcript);
              } else {
                console.error('❌ Audio processing failed:', response.statusText);
                options.onError?.('Audio processing failed');
              }
              
            } catch (error) {
              console.error('❌ Audio processing error:', error);
              options.onError?.('Failed to process audio');
              
              // Legacy WebRTC attempt as final fallback (will likely fail)
              if (dataChannelRef.current?.readyState === 'open') {
                const message: RTCDataChannelMessage = {
                  type: 'voice_message',
                  payload: { audioData: base64Audio }
                };
                
                dataChannelRef.current.send(JSON.stringify(message));
                console.log('📤 Audio sent via WebRTC Data Channel (legacy fallback)');
              }
            }
          }
        };
        
        reader.readAsDataURL(audioBlob);
        audioChunksRef.current = [];
      };

      // Iniciar gravação
      mediaRecorder.start();
      setIsListening(true);
      
      console.log('✅ WebRTC audio listening started');
      return true;

    } catch (error) {
      console.error('❌ Error starting WebRTC listening:', error);
      options.onError?.('Erro ao iniciar escuta WebRTC');
      return false;
    }
  }, [isInitialized, options, initializePeerConnection]);

  // 🛑 Parar gravação
  const stopListening = useCallback(() => {
    console.log('🛑 Stopping WebRTC audio listening...');
    
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    
    setIsListening(false);
    console.log('✅ WebRTC listening stopped');
  }, []);

  // 📤 Enviar dados via WebRTC
  const sendMessage = useCallback((type: RTCDataChannelMessage['type'], payload: any) => {
    if (dataChannelRef.current?.readyState === 'open') {
      const message: RTCDataChannelMessage = { type, payload };
      dataChannelRef.current.send(JSON.stringify(message));
      console.log(`📤 Sent WebRTC message: ${type}`);
      return true;
    } else {
      console.warn('⚠️ WebRTC Data Channel not ready');
      return false;
    }
  }, []);

  // 🧹 Cleanup
  const cleanup = useCallback(() => {
    console.log('🧹 Cleaning up WebRTC resources...');
    
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
    }
    
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
    
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach(track => track.stop());
    }
    
    if (audioContextRef.current) {
      audioContextRef.current.close();
    }
    
    if (peerConnectionRef.current) {
      peerConnectionRef.current.close();
    }
    
    setIsConnected(false);
    setIsListening(false);
    setIsInitialized(false);
  }, []);

  // 🔧 Auto-inicialização
  useEffect(() => {
    // Aguardar um pouco antes da inicialização automática
    const timer = setTimeout(() => {
      initializePeerConnection();
    }, 2000);

    return () => {
      clearTimeout(timer);
      cleanup();
    };
  }, [initializePeerConnection, cleanup]);

  return {
    // Estados
    isConnected,
    isListening, 
    isInitialized,
    connectionState,
    audioLevel,
    
    // Métodos
    startListening,
    stopListening,
    sendMessage,
    reinitialize: initializePeerConnection,
    cleanup,
    
    // Refs (para debugging)
    peerConnection: peerConnectionRef.current,
    dataChannel: dataChannelRef.current
  };
}