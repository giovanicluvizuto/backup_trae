import { useState, useEffect, useRef, useCallback } from "react";
// Importar tipos globais da Web Speech API
import '../types/web-speech-api.d.ts';

export function useSimpleSpeech() {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [isSupported, setIsSupported] = useState(false);
  const [audioData, setAudioData] = useState<string | null>(null);
  const [isUnstable, setIsUnstable] = useState(false);
  const [useFallback, setUseFallback] = useState(false);
  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const silenceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const errorCountRef = useRef<number>(0);
  const unstableTimerRef = useRef<NodeJS.Timeout | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    // Check if speech recognition is supported
    if (typeof window !== "undefined") {
      console.log('🔍 [NGROK DEBUG] Verificando suporte a Speech Recognition...');
      console.log('🔍 [NGROK DEBUG] User Agent:', navigator.userAgent);
      console.log('🔍 [NGROK DEBUG] Platform:', navigator.platform);
      console.log('🔍 [NGROK DEBUG] Is Mobile:', /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent));
      console.log('🔍 [NGROK DEBUG] Current protocol:', window.location.protocol);
      console.log('🔍 [NGROK DEBUG] Is HTTPS:', window.location.protocol === 'https:');
      console.log('🔍 [NGROK DEBUG] Is ngrok:', window.location.host.includes('ngrok'));
      
      // Verificar se MediaRecorder está disponível para fallback
      const hasMediaRecorder = navigator.mediaDevices && navigator.mediaDevices.getUserMedia && window.MediaRecorder;
      console.log('🔍 [NGROK DEBUG] MediaRecorder disponível:', !!hasMediaRecorder);
      
      // Detecção inteligente de compatibilidade
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      console.log('🔍 [COMPATIBILITY] SpeechRecognition disponível:', !!SpeechRecognition);
      console.log('🔍 [COMPATIBILITY] MediaRecorder disponível:', !!hasMediaRecorder);
      
      // Verificar se é um ambiente que pode ter problemas com Speech Recognition
      const isMobile = /Android|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini/i.test(navigator.userAgent);
      const isNgrok = window.location.host.includes('ngrok');
      const isHTTPS = window.location.protocol === 'https:';
      
      console.log('🔍 [COMPATIBILITY] Mobile:', isMobile, 'Ngrok:', isNgrok, 'HTTPS:', isHTTPS);
      
      if (SpeechRecognition) {
        // Tentar criar uma instância para verificar se realmente funciona
        try {
          const testRecognition = new SpeechRecognition();
          console.log('✅ [COMPATIBILITY] Speech Recognition testado com sucesso');
          setIsSupported(true);
          setUseFallback(false);
          recognitionRef.current = testRecognition;
        
        const recognition = recognitionRef.current;
        recognition.continuous = true; // Enable continuous listening
        recognition.interimResults = true; // Show interim results
        recognition.lang = "pt-BR";
        recognition.maxAlternatives = 1;
        
        // Configurações para melhorar detecção
        if (recognition.speechTimeouts) {
          recognition.speechTimeouts.listening = 30000; // 30 segundos aguardando fala
          recognition.speechTimeouts.speech = 10000; // 10 segundos de fala contínua
        }

        recognition.onresult = (event: any) => {
          console.log('🗣️ Speech event received, processing results...');
          let finalTranscript = '';
          
          for (let i = 0; i < event.results.length; i++) {
            const transcript = event.results[i][0].transcript;
            if (event.results[i].isFinal) {
              finalTranscript += transcript;
              console.log('✅ Final transcript:', transcript);
            }
          }
          
          if (finalTranscript && finalTranscript.trim()) {
            // FILTRO ANTI-FEEDBACK: Apenas para frases muito longas e complexas da IA
            const lowerTranscript = finalTranscript.toLowerCase();
            
            // Só bloqueia se for muito longo E contém frases específicas da IA
            const isVeryLong = finalTranscript.length > 100;
            const hasSpecificAIPhrases = lowerTranscript.includes('padre antônio') || 
                                        lowerTranscript.includes('às suas ordens') || 
                                        lowerTranscript.includes('em que posso ajudar');
            
            if (isVeryLong && hasSpecificAIPhrases) {
              console.log('🚫 FILTRO: Detectado possível feedback da IA, ignorando:', finalTranscript);
              return;
            }
            
            console.log('📝 Setting final transcript for processing:', finalTranscript);
            setTranscript(finalTranscript);
            
            // Clear any existing timer
            if (silenceTimerRef.current) {
              clearTimeout(silenceTimerRef.current);
            }
            
            // Auto-stop after getting final result and brief pause
            silenceTimerRef.current = setTimeout(() => {
              console.log('⏰ Auto-stopping after final transcript');
              setIsListening(false);
              if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
                mediaRecorderRef.current.stop();
              }
              if (recognitionRef.current) {
                try {
                  recognitionRef.current.stop();
                } catch (error) {
                  console.log("Recognition already stopped");
                }
              }
            }, 1500);
          }
        };

        recognition.onerror = (event: any) => {
          console.error("❌ Speech recognition error:", event.error);
          console.error("Error details:", event);
          
          // Incrementar contador de erros
          errorCountRef.current += 1;
          
          // Detectar instabilidade (múltiplos erros em sequência)
          if (errorCountRef.current >= 3) {
            console.log('🚨 Sistema instável detectado - ativando modo de recuperação');
            setIsUnstable(true);
            
            // Limpar instabilidade após 5 segundos
            if (unstableTimerRef.current) {
              clearTimeout(unstableTimerRef.current);
            }
            unstableTimerRef.current = setTimeout(() => {
              setIsUnstable(false);
              errorCountRef.current = 0;
              console.log('✅ Sistema estabilizado');
            }, 5000);
          }
          
          // IGNORAR erros comuns e tentar continuar
          if (event.error === 'no-speech' || event.error === 'network') {
            console.log(`🔄 Ignorando erro ${event.error} - mantendo escuta ativa`);
            
            // Para erro de "no-speech", reiniciar imediatamente
            if (event.error === 'no-speech' && isListening) {
              console.log('🔄 Reiniciando reconhecimento após no-speech...');
              setTimeout(() => {
                try {
                  if (recognitionRef.current && isListening) {
                    recognitionRef.current.start();
                  }
                } catch (error) {
                  console.log('Reconhecimento já ativo');
                }
              }, 100);
            }
            
            // Para erros de rede, processar com fallback e continuar
            if (event.error === 'network') {
              console.log('🔧 Erro de rede - usando fallback para continuar processamento');
              
              // Forçar parada e processamento do que foi capturado
              setIsListening(false);
              if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
                console.log('🔧 Forçando parada do MediaRecorder devido a erro de rede');
                mediaRecorderRef.current.stop();
              }
              
              // Marcar como instável temporariamente
              setIsUnstable(true);
              setTimeout(() => setIsUnstable(false), 3000);
              
              return;
            }
            
            // Para no-speech, apenas reiniciar
            if (event.error === 'no-speech') {
              console.log('🔄 Reiniciando após no-speech...');
              setTimeout(() => {
                try {
                  if (recognitionRef.current && isListening) {
                    recognitionRef.current.start();
                  }
                } catch (error) {
                  console.log('Reconhecimento já ativo');
                }
              }, 100);
              return;
            }
          }
          
          setIsListening(false);
        };

        recognition.onstart = () => {
          console.log('🎤 Speech recognition started and listening...');
        };

        recognition.onend = () => {
          console.log('🛑 Speech recognition ended');
          setIsListening(false);
        };

        recognition.onspeechstart = () => {
          console.log('🗣️ Speech detected - user is speaking');
          // Clear silence timer when user starts speaking again
          if (silenceTimerRef.current) {
            clearTimeout(silenceTimerRef.current);
            silenceTimerRef.current = null;
            console.log('🗣️ User speaking again - cancelling auto-stop timer');
          }
        };

        recognition.onspeechend = () => {
          console.log('🔇 Speech ended - user stopped speaking');
          // Start timer to automatically stop after 2 seconds of silence
          if (silenceTimerRef.current) {
            clearTimeout(silenceTimerRef.current);
          }
          silenceTimerRef.current = setTimeout(() => {
            console.log('⏰ 2 seconds of silence detected - auto stopping and processing');
            if (isListening) {
              setIsListening(false);
              if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
                mediaRecorderRef.current.stop();
              }
              if (recognitionRef.current) {
                try {
                  recognitionRef.current.stop();
                } catch (error) {
                  console.log("Recognition already stopped");
                }
              }
            }
          }, 2000);
        };

        recognition.onsoundstart = () => {
          console.log('🔊 Sound detected');
        };

        recognition.onsoundend = () => {
          console.log('🔇 Sound ended');
        };

        } catch (speechError) {
          console.error('❌ [COMPATIBILITY] Erro ao criar Speech Recognition:', speechError);
          // Fallback para MediaRecorder se Speech Recognition falhar
          if (hasMediaRecorder) {
            console.log('🔄 [COMPATIBILITY] Usando MediaRecorder como fallback');
            setUseFallback(true);
            setIsSupported(true);
          } else {
            console.error('🚫 [COMPATIBILITY] Nenhuma opção disponível');
            setIsSupported(false);
          }
        }
      } else if (hasMediaRecorder) {
        // Fallback: usar apenas MediaRecorder
        console.log('🔄 [COMPATIBILITY] Speech Recognition não disponível, usando MediaRecorder');
        setUseFallback(true);
        setIsSupported(true);
      } else {
        console.error('🚫 [COMPATIBILITY] Nenhuma API de reconhecimento disponível');
        setIsSupported(false);
      }
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop();
      }
      if (silenceTimerRef.current) {
        clearTimeout(silenceTimerRef.current);
      }
    };
  }, []);

  const startListening = useCallback(async () => {
    if (isListening) {
      console.log("Already listening, skipping...");
      return;
    }
    
    console.log("🎤 [MOBILE DEBUG] Starting listening process...");
    console.log("🎤 [MOBILE DEBUG] Is supported:", isSupported);
    console.log("🎤 [MOBILE DEBUG] Recognition ref:", !!recognitionRef.current);
    console.log("🎤 [MOBILE DEBUG] MediaDevices available:", !!navigator.mediaDevices);
    console.log("🎤 [MOBILE DEBUG] getUserMedia available:", !!navigator.mediaDevices?.getUserMedia);
    
    setIsListening(true);
    setTranscript("");
    setAudioData(null);
    audioChunksRef.current = [];
    
    try {
      console.log("🎤 [MOBILE DEBUG] Requesting microphone access...");
      console.log("🎤 [MOBILE DEBUG] Navigator permissions:", navigator.permissions ? 'Available' : 'Not available');
      
      // Check permissions first on mobile
      if (navigator.permissions) {
        try {
          const permission = await navigator.permissions.query({ name: 'microphone' as PermissionName });
          console.log("🎤 [MOBILE DEBUG] Microphone permission state:", permission.state);
        } catch (permError) {
          console.log("🎤 [MOBILE DEBUG] Permission query failed:", permError);
        }
      }
      
      // Get microphone access
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      console.log("✅ [MOBILE DEBUG] Microphone access granted");
      console.log("✅ [MOBILE DEBUG] Stream tracks:", stream.getTracks().length);
      
      // 🔧 CORREÇÃO ANDROID: Configurar AudioContext ultra-sensível baseado nos testes bem-sucedidos
      try {
        const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
        const audioContext = new AudioContextClass();
        
        // Criar analyser com configurações ultra-sensíveis que funcionaram nos testes
        const analyser = audioContext.createAnalyser();
        analyser.fftSize = 2048; // Configuração que funcionou nos testes
        analyser.minDecibels = -100; // Ultra-sensível
        analyser.maxDecibels = 0;
        analyser.smoothingTimeConstant = 0; // Sem suavização para máxima sensibilidade
        
        // Conectar stream ao analyser para monitoramento
        const source = audioContext.createMediaStreamSource(stream);
        source.connect(analyser);
        
        console.log("✅ [ANDROID FIX] AudioContext ultra-sensível configurado:", {
          fftSize: analyser.fftSize,
          minDecibels: analyser.minDecibels,
          maxDecibels: analyser.maxDecibels,
          smoothingTimeConstant: analyser.smoothingTimeConstant
        });
        
        // Monitorar níveis de áudio para debug
        const monitorAudio = () => {
          const dataArray = new Uint8Array(analyser.frequencyBinCount);
          analyser.getByteFrequencyData(dataArray);
          
          const max = Math.max(...dataArray);
          if (max > 0) {
            console.log("🎤 [ANDROID FIX] Áudio detectado - Max:", max);
          }
        };
        
        // Monitorar por 3 segundos para debug
        const monitorInterval = setInterval(monitorAudio, 100);
        setTimeout(() => clearInterval(monitorInterval), 3000);
        
      } catch (audioContextError) {
        console.warn("⚠️ [ANDROID FIX] Erro ao configurar AudioContext ultra-sensível:", audioContextError);
      }
      
      // Setup MediaRecorder for audio capture
      const mediaRecorder = new MediaRecorder(stream);
      mediaRecorderRef.current = mediaRecorder;

      mediaRecorder.ondataavailable = (event) => {
        console.log("📊 Audio data available, size:", event.data.size);
        if (event.data.size > 0) {
          audioChunksRef.current.push(event.data);
        }
      };

      mediaRecorder.onstop = async () => {
        console.log("🛑 MediaRecorder stopped, processing audio...");
        console.log("📊 Audio chunks collected:", audioChunksRef.current.length);
        
        if (audioChunksRef.current.length > 0) {
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/webm' });
          console.log("📦 Audio blob size:", audioBlob.size, "bytes");
          
          // Check if audio blob has meaningful content (not just silence)
          if (audioBlob.size > 1000) { // Only process if audio is substantial
            
            if (useFallback) {
              // Usar Speech Recognition nativa como fallback
              try {
                console.log("🔄 [FALLBACK] Tentando Speech Recognition nativa...");
                const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
                
                if (SpeechRecognition) {
                  const recognition = new SpeechRecognition();
                  recognition.continuous = false;
                  recognition.interimResults = false;
                  recognition.lang = 'pt-BR';
                  
                  recognition.onresult = (event) => {
                    const result = event.results[0][0].transcript;
                    console.log("✅ [FALLBACK] Transcrição nativa:", result);
                    if (result && result.trim()) {
                      setTranscript(result.trim());
                    }
                  };
                  
                  recognition.onerror = (event) => {
                    console.error("❌ [FALLBACK] Erro na Speech Recognition nativa:", event.error);
                    // Fallback para base64 se Speech Recognition falhar
                    const reader = new FileReader();
                    reader.onloadend = () => {
                      const base64Audio = (reader.result as string).split(',')[1];
                      console.log("✅ Fallback para base64, length:", base64Audio.length);
                      setAudioData(base64Audio);
                    };
                    reader.readAsDataURL(audioBlob);
                  };
                  
                  // Tentar usar a Speech Recognition nativa
                  recognition.start();
                } else {
                  // Se não há Speech Recognition, usar base64
                  console.log("🔄 [FALLBACK] Usando base64 como último recurso");
                  const reader = new FileReader();
                  reader.onloadend = () => {
                    const base64Audio = (reader.result as string).split(',')[1];
                    console.log("✅ Base64 fallback, length:", base64Audio.length);
                    setAudioData(base64Audio);
                  };
                  reader.readAsDataURL(audioBlob);
                }
              } catch (fallbackError) {
                console.error("❌ [FALLBACK] Erro no fallback nativo:", fallbackError);
                // Último recurso: base64
                const reader = new FileReader();
                reader.onloadend = () => {
                  const base64Audio = (reader.result as string).split(',')[1];
                  console.log("✅ Último recurso base64, length:", base64Audio.length);
                  setAudioData(base64Audio);
                };
                reader.readAsDataURL(audioBlob);
              }
            } else {
              // Usar método original com base64
              const reader = new FileReader();
              reader.onloadend = () => {
                const base64Audio = (reader.result as string).split(',')[1];
                console.log("✅ Audio converted to base64, length:", base64Audio.length);
                setAudioData(base64Audio);
              };
              reader.readAsDataURL(audioBlob);
            }
          } else {
            console.log("🔇 Audio too small (likely silence), not processing");
            setAudioData(null);
          }
        } else {
          console.log("❌ No audio chunks collected");
          setAudioData(null);
        }
        
        // Stop all tracks
        if (streamRef.current) {
          streamRef.current.getTracks().forEach(track => track.stop());
          streamRef.current = null;
        }
      };

      // Start recording
      console.log("🔴 Starting MediaRecorder...");
      mediaRecorder.start();

      // Start speech recognition if available
      if (recognitionRef.current) {
        try {
          console.log("🗣️ Starting speech recognition...");
          recognitionRef.current.start();
          console.log("✅ Speech recognition started successfully");
        } catch (error) {
          console.error("❌ Speech recognition error:", error);
          setIsListening(false);
        }
      } else {
        console.log("🔄 [FALLBACK] Usando apenas MediaRecorder");
        // Auto-stop after 10 seconds for fallback mode
        setTimeout(() => {
          if (isListening && mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
            console.log("⏰ [FALLBACK] Auto-stopping after 10 seconds");
            mediaRecorderRef.current.stop();
            setIsListening(false);
          }
        }, 10000);
      }
    } catch (error) {
      console.error("❌ [MOBILE DEBUG] Error starting audio recording:", error);
      console.error("❌ [MOBILE DEBUG] Error name:", error.name);
      console.error("❌ [MOBILE DEBUG] Error message:", error.message);
      console.error("❌ [MOBILE DEBUG] Error stack:", error.stack);
      
      // Specific error handling for mobile
      if (error.name === 'NotAllowedError') {
        console.error("🚫 [MOBILE DEBUG] Microphone permission denied by user");
      } else if (error.name === 'NotFoundError') {
        console.error("🚫 [MOBILE DEBUG] No microphone found on device");
      } else if (error.name === 'NotSupportedError') {
        console.error("🚫 [MOBILE DEBUG] getUserMedia not supported on this browser");
      } else if (error.name === 'OverconstrainedError') {
        console.error("🚫 [MOBILE DEBUG] Audio constraints cannot be satisfied");
      }
      
      setIsListening(false);
    }
  }, []);

  const stopListening = useCallback(() => {
    if (!isListening) return;
    
    console.log('🛑 Stopping listening...');
    setIsListening(false);
    
    // Stop MediaRecorder first
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      console.log('🛑 Stopping MediaRecorder...');
      mediaRecorderRef.current.stop();
    }
    
    // Stop speech recognition (only if not using fallback)
    if (!useFallback && recognitionRef.current) {
      try {
        console.log('🛑 Stopping speech recognition...');
        recognitionRef.current.stop();
      } catch (error) {
        console.log("Recognition already stopped");
      }
    }
    
    // Stop stream tracks
    if (streamRef.current) {
      streamRef.current.getTracks().forEach(track => track.stop());
      streamRef.current = null;
    }
  }, [isListening, useFallback]);

  const speak = useCallback((text: string) => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "pt-BR";
      utterance.rate = 0.9;
      utterance.pitch = 1;
      speechSynthesis.speak(utterance);
    }
  }, []);

  return {
    isListening,
    transcript,
    audioData,
    startListening,
    stopListening,
    speak,
    isSupported,
    isUnstable,
    useFallback,
  };
}