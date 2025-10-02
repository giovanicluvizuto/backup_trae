import { useState, useEffect, useRef, useCallback } from 'react';

// Implementação alternativa usando annyang para Android
export function useAnnyangSpeech() {
  const [isListening, setIsListening] = useState(false);
  const [transcript, setTranscript] = useState("");
  const [isSupported, setIsSupported] = useState(false);
  const [audioLevel, setAudioLevel] = useState(0);
  
  const annyangRef = useRef<any>(null);
  const lastTranscriptRef = useRef<string>("");

  useEffect(() => {
    // Carregar annyang dinamicamente
    const loadAnnyang = async () => {
      try {
        const annyang = (await import('annyang')).default;
        
        if (annyang) {
          console.log('🎤 Annyang carregado com sucesso para Android!');
          setIsSupported(true);
          annyangRef.current = annyang;
          
          // Configurar para português brasileiro
          annyang.setLanguage('pt-BR');
          
          // Configurar comandos para capturar qualquer coisa
          const commands = {
            '*speech': (speech: string) => {
              console.log('🗣️ Annyang detectou fala:', speech);
              if (speech && speech.trim() && speech !== lastTranscriptRef.current) {
                lastTranscriptRef.current = speech;
                setTranscript(speech);
              }
            }
          };
          
          annyang.addCommands(commands);
          
          // Callbacks para debug
          annyang.addCallback('start', () => {
            console.log('🎤 Annyang iniciado');
            setIsListening(true);
          });
          
          annyang.addCallback('end', () => {
            console.log('🛑 Annyang parado');
            setIsListening(false);
          });
          
          annyang.addCallback('result', (phrases: string[]) => {
            console.log('📝 Resultados Annyang:', phrases);
            if (phrases && phrases.length > 0) {
              const bestResult = phrases[0];
              if (bestResult && bestResult.trim()) {
                console.log('✅ Melhor resultado:', bestResult);
                setTranscript(bestResult);
              }
            }
          });
          
          annyang.addCallback('error', (error: any) => {
            console.log('❌ Erro Annyang:', error);
          });
          
        } else {
          console.log('❌ Annyang não disponível');
        }
      } catch (error) {
        console.log('❌ Erro ao carregar Annyang:', error);
      }
    };

    loadAnnyang();
  }, []);

  const startListening = useCallback(() => {
    if (annyangRef.current && !isListening) {
      console.log('🎤 Iniciando Annyang...');
      lastTranscriptRef.current = "";
      setTranscript("");
      annyangRef.current.start();
    }
  }, [isListening]);

  const stopListening = useCallback(() => {
    if (annyangRef.current && isListening) {
      console.log('🛑 Parando Annyang...');
      annyangRef.current.abort();
      setIsListening(false);
    }
  }, [isListening]);

  return {
    isListening,
    transcript,
    startListening,
    stopListening,
    isSupported,
    audioLevel: 50 // Mock do nível de áudio
  };
}