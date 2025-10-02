import { useState, useEffect, useRef, useCallback } from "react";

// Extend Window interface to include speech recognition
declare global {
  interface Window {
    SpeechRecognition: any;
    webkitSpeechRecognition: any;
  }
}

export function useSpeech() {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [isSupported, setIsSupported] = useState(false);
  const [audioData, setAudioData] = useState<string | null>(null);
  const [isUnstable, setIsUnstable] = useState(false);
  const recognitionRef = useRef<any>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const audioChunksRef = useRef<Blob[]>([]);
  const silenceTimerRef = useRef<NodeJS.Timeout | null>(null);
  const lastSpeechTimeRef = useRef<number>(0);
  const pauseDetectionRef = useRef<boolean>(false);
  const errorCountRef = useRef<number>(0);
  const unstableTimerRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    // Check if speech recognition is supported
    if (typeof window !== "undefined") {
      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SpeechRecognition) {
        setIsSupported(true);
        recognitionRef.current = new SpeechRecognition();
        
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
          // REMOVIDO: Auto-restart que estava causando loop infinito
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
          // Start timer to automatically stop after 2 seconds of silence (reduced for better responsiveness)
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
    
    console.log("🎤 Starting listening process...");
    setIsListening(true);
    setTranscript("");
    setAudioData(null);
    audioChunksRef.current = [];
    
    try {
      console.log("🎤 Requesting microphone access...");
      // Get microphone access
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      console.log("✅ Microphone access granted");
      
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
          const audioBlob = new Blob(audioChunksRef.current, { type: 'audio/wav' });
          console.log("📦 Audio blob size:", audioBlob.size, "bytes");
          
          // Check if audio blob has meaningful content (not just silence)
          if (audioBlob.size > 1000) { // Only process if audio is substantial
            const reader = new FileReader();
            reader.onloadend = () => {
              const base64Audio = (reader.result as string).split(',')[1];
              console.log("✅ Audio converted to base64, length:", base64Audio.length);
              setAudioData(base64Audio);
            };
            reader.readAsDataURL(audioBlob);
          } else {
            console.log("🔇 Audio too small (likely silence), not processing");
            setAudioData(null);
          }
        } else {
          console.log("❌ No audio chunks collected");
          setAudioData(null);
        }
        
        // Stop all tracks
        stream.getTracks().forEach(track => track.stop());
      };

      // Start recording
      console.log("🔴 Starting MediaRecorder...");
      mediaRecorder.start();

      // Start speech recognition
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
        console.log("❌ Speech recognition not available");
      }
    } catch (error) {
      console.error("❌ Error starting audio recording:", error);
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
    
    // Stop speech recognition
    if (recognitionRef.current) {
      try {
        console.log('🛑 Stopping speech recognition...');
        recognitionRef.current.stop();
      } catch (error) {
        console.log("Recognition already stopped");
      }
    }
  }, [isListening]);

  // Função específica para parar IMEDIATAMENTE o microfone (para usar quando IA está falando)
  const forceStopListening = useCallback(() => {
    console.log('🚨 FORÇA PARADA DO MICROFONE - IA está falando');
    setIsListening(false);
    setAudioLevel(0);
    
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
        recognitionRef.current.stop();
        console.log('🚨 Microfone forçadamente parado');
      } catch (error) {
        console.log('Microfone já estava parado');
      }
    }
    
    if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
      mediaRecorderRef.current.stop();
    }
  }, []);

  const speak = useCallback((text: string) => {
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      // 🚨 SOLUÇÃO BASEADA NA PESQUISA WEB 🚨
      // SEMPRE cancelar sínteses anteriores antes de speak() para evitar problemas
      speechSynthesis.cancel();
      
      // 🚨 FORÇA PARAR O MICROFONE QUANDO IA VAI FALAR 🚨
      forceStopListening();
      
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.lang = "pt-BR";
      utterance.rate = 0.9;
      utterance.pitch = 1;
      speechSynthesis.speak(utterance);
    }
  }, [forceStopListening]);

  return {
    isListening,
    transcript,
    audioData,
    startListening,
    stopListening,
    forceStopListening, // Função para parar IMEDIATAMENTE o microfone
    speak,
    isSupported,
    isUnstable,
  };
}
