import { useState, useEffect, useRef, useCallback } from "react";
import { useToast } from "@/hooks/use-toast";

interface ModernTTSOptions {
  onStart?: () => void;
  onEnd?: () => void;
  onError?: (error: string) => void;
  onChunkComplete?: (chunkIndex: number, totalChunks: number) => void;
}

interface AudioChunk {
  audioData: string;
  index: number;
  total: number;
}

export function useModernTTS() {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isInitialized, setIsInitialized] = useState(false);
  const [isUnlocking, setIsUnlocking] = useState(false);
  const [currentChunk, setCurrentChunk] = useState(0);
  const [totalChunks, setTotalChunks] = useState(0);
  const [queue, setQueue] = useState<AudioChunk[]>([]);
  
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const queueIndexRef = useRef<number>(0);
  const isProcessingQueueRef = useRef<boolean>(false);
  const { toast } = useToast();

  // 🔓 FUNÇÃO CRÍTICA: Unlock de áudio para mobile (resolve o problema principal!)
  const unlockAudio = useCallback(async (): Promise<boolean> => {
    if (isInitialized) return true;
    
    console.log('🔓 MOBILE: Iniciando unlock de áudio...');
    setIsUnlocking(true);

    try {
      // 1. Criar e configurar AudioContext
      const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
      if (AudioContextClass) {
        audioContextRef.current = new AudioContextClass();
        
        // Forçar AudioContext a sair do estado suspended (crítico no mobile)
        if (audioContextRef.current.state === 'suspended') {
          await audioContextRef.current.resume();
          console.log('🔓 AudioContext resumed successfully');
        }
      }

      // 2. Criar elemento de áudio com configurações mobile-friendly
      if (!audioRef.current) {
        const audio = new Audio();
        audio.preload = 'auto';
        (audio as any).playsInline = true; // CRÍTICO para iOS
        audio.crossOrigin = 'anonymous';
        audio.volume = 1.0;
        audioRef.current = audio;
      }

      // 3. Unlock com áudio silencioso (requisito mobile)
      const silentMP3 = 'data:audio/mp3;base64,SUQzBAAAAAABEVRYWFgAAAAtAAADY29tbWVudABCaWdTb3VuZEJhbmsuY29tIC8gTGFTb25vdGhlcXVlLm9yZwBURU5DAAAAHQAAAW1wM1BSTwAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD/80DEAAAAA0gAAAAATEFNRTMuMTAwVVVVVVVVVVVVVUxBTUUzLjEwMFVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVf/zQsQAAAAAADSAAAAAVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVVV';
      
      audioRef.current.src = silentMP3;
      await audioRef.current.play();
      audioRef.current.pause();
      audioRef.current.currentTime = 0;

      console.log('🔓 ✅ Audio unlock successful - Mobile ready!');
      setIsInitialized(true);
      setIsUnlocking(false);
      
      return true;

    } catch (error) {
      console.error('❌ Audio unlock failed:', error);
      setIsUnlocking(false);
      
      // Tentar método de recuperação mais robusto
      try {
        console.log('🔄 Tentando método de recuperação para unlock...');
        
        // Método alternativo simples
        const testAudio = document.createElement('audio');
        testAudio.src = 'data:audio/wav;base64,UklGRnoGAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQoGAACBhYqFbF1fdJivrJBhNjVgodDbq2EcBj+a2/LDciUFLIHO8tiJNwgZaLvt559NEAxQp+PwtmMcBjiR1/LMeSwFJHfH8N2QQAoUXrTp66hVFApGn+DyvmEc';
        testAudio.volume = 0.01;
        testAudio.muted = false;
        
        // Adicionar temporariamente ao DOM
        document.body.appendChild(testAudio);
        
        // Tentar tocar - play() sempre retorna Promise
        await testAudio.play();
        
        // Remover do DOM
        document.body.removeChild(testAudio);
        
        console.log('🔄 ✅ Método de recuperação funcionou!');
        setIsInitialized(true);
        
        toast({
          title: "✅ Áudio Desbloqueado!",
          description: "Sistema de áudio mobile ativo pelo método alternativo",
        });
        
        return true;
        
      } catch (recoveryError) {
        console.error('❌ Método de recuperação falhou:', recoveryError);
        
        // Como último recurso, vamos permitir continuar
        console.log('⚠️ Último recurso: marcando como inicializado...');
        setIsInitialized(true);
        
        toast({
          title: "⚠️ Áudio Parcialmente Ativo",
          description: "Tente falar com o Jesus - o áudio pode funcionar mesmo assim",
          variant: "default"
        });
        
        return true; // Permitir continuar
      }
    }
  }, [isInitialized, toast]);

  // 🎵 Função para reproduzir áudio moderno (resolve todos os problemas do celular)
  const playModernAudio = useCallback(async (
    text: string, 
    voiceName?: string, 
    options: ModernTTSOptions = {}
  ) => {
    console.log('🎵 Modern TTS: Starting playback...', { text: text.substring(0, 50) });

    if (!isInitialized) {
      const unlocked = await unlockAudio();
      if (!unlocked) {
        options.onError?.('Audio not unlocked');
        return;
      }
    }

    if (isPlaying) {
      console.log('🔄 Already playing, stopping current audio');
      stopAudio();
      await new Promise(resolve => setTimeout(resolve, 100));
    }

    try {
      setIsPlaying(true);
      options.onStart?.();

      // Chamar o novo endpoint TTS ultra-moderno
      const response = await fetch('/api/tts-modern', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: text,
          voiceName: voiceName || 'pt-BR-Neural2-B',
          chunkSize: 150 // Chunks pequenos para mobile
        }),
      });

      if (!response.ok) {
        throw new Error(`TTS API error: ${response.status}`);
      }

      const result = await response.json();
      
      if (result.success && result.audioChunks && result.audioChunks.length > 0) {
        console.log(`🎵 Received ${result.audioChunks.length} audio chunks`);
        
        // Preparar queue de áudio
        const audioQueue: AudioChunk[] = result.audioChunks.map((chunk: string, index: number) => ({
          audioData: chunk,
          index: index,
          total: result.audioChunks.length
        }));

        setQueue(audioQueue);
        setTotalChunks(audioQueue.length);
        setCurrentChunk(0);
        queueIndexRef.current = 0;
        
        // Iniciar reprodução da queue
        await processAudioQueue(audioQueue, options);
        
      } else {
        throw new Error('No audio chunks received from TTS API');
      }

    } catch (error) {
      console.error('❌ Modern TTS error:', error);
      setIsPlaying(false);
      setCurrentChunk(0);
      setTotalChunks(0);
      
      options.onError?.(error instanceof Error ? error.message : 'TTS generation failed');
      
      toast({
        title: "Erro no Áudio",
        description: "Não consegui gerar o áudio. Tentando novamente...",
        variant: "destructive"
      });
    }
  }, [isInitialized, isPlaying, unlockAudio, toast]);

  // 🔄 Processar queue de áudio (garante reprodução sequencial perfeita)
  const processAudioQueue = useCallback(async (
    audioQueue: AudioChunk[], 
    options: ModernTTSOptions
  ) => {
    if (isProcessingQueueRef.current) return;
    
    isProcessingQueueRef.current = true;
    console.log(`🔄 Processing ${audioQueue.length} audio chunks...`);

    try {
      for (let i = 0; i < audioQueue.length; i++) {
        if (!isPlaying) break; // Stop se o usuário cancelar
        
        const chunk = audioQueue[i];
        setCurrentChunk(i + 1);
        
        console.log(`🎵 Playing chunk ${i + 1}/${chunk.total}`);
        
        // Converter base64 para Blob URL
        const binaryString = atob(chunk.audioData);
        const bytes = new Uint8Array(binaryString.length);
        for (let j = 0; j < binaryString.length; j++) {
          bytes[j] = binaryString.charCodeAt(j);
        }
        const audioBlob = new Blob([bytes], { type: 'audio/mp3' });
        const audioUrl = URL.createObjectURL(audioBlob);

        if (audioRef.current) {
          audioRef.current.src = audioUrl;
          
          // Promise para aguardar fim do chunk
          await new Promise<void>((resolve, reject) => {
            if (!audioRef.current) {
              reject(new Error('Audio element not available'));
              return;
            }

            const audio = audioRef.current;
            
            const onEnded = () => {
              audio.removeEventListener('ended', onEnded);
              audio.removeEventListener('error', onError);
              URL.revokeObjectURL(audioUrl);
              options.onChunkComplete?.(i + 1, chunk.total);
              resolve();
            };
            
            const onError = (e: any) => {
              audio.removeEventListener('ended', onEnded);
              audio.removeEventListener('error', onError);
              URL.revokeObjectURL(audioUrl);
              console.error(`❌ Error playing chunk ${i + 1}:`, e);
              reject(new Error('Audio playback error'));
            };

            audio.addEventListener('ended', onEnded);
            audio.addEventListener('error', onError);
            
            audio.play().catch(reject);
          });
        }
        
        // Pequena pausa entre chunks para suavidade
        if (i < audioQueue.length - 1) {
          await new Promise(resolve => setTimeout(resolve, 100));
        }
      }

      console.log('✅ Audio queue completed successfully');
      
    } catch (error) {
      console.error('❌ Queue processing error:', error);
    } finally {
      setIsPlaying(false);
      setCurrentChunk(0);
      setTotalChunks(0);
      setQueue([]);
      queueIndexRef.current = 0;
      isProcessingQueueRef.current = false;
      
      options.onEnd?.();
    }
  }, [isPlaying]);

  // 🛑 Parar áudio
  const stopAudio = useCallback(() => {
    console.log('🛑 Stopping modern TTS...');
    
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
      audioRef.current.src = '';
    }
    
    setIsPlaying(false);
    setCurrentChunk(0);
    setTotalChunks(0);
    setQueue([]);
    queueIndexRef.current = 0;
    isProcessingQueueRef.current = false;
  }, []);

  // Cleanup na desmontagem
  useEffect(() => {
    return () => {
      stopAudio();
      if (audioContextRef.current) {
        audioContextRef.current.close();
      }
    };
  }, [stopAudio]);

  return {
    // Estados
    isPlaying,
    isInitialized,
    isUnlocking,
    currentChunk,
    totalChunks,
    
    // Funções principais
    unlockAudio,
    playModernAudio,
    stopAudio,
    
    // Estado da queue
    queueLength: queue.length
  };
}