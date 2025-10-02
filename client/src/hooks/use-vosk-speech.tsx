import { useState, useEffect, useRef } from 'react';

// Vosk para reconhecimento de voz gratuito e offline
export const useVoskSpeech = () => {
  const [isVoskReady, setIsVoskReady] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const voskModelRef = useRef<any>(null);
  const voskRecRef = useRef<any>(null);

  // Inicializar Vosk com modelo português brasileiro
  useEffect(() => {
    const initVosk = async () => {
      try {
        console.log('🎙️ Inicializando Vosk para português brasileiro...');
        
        // Importar Vosk dinamicamente
        const { createModel, createRecognizer } = await import('vosk-browser');
        
        // Baixar modelo português brasileiro pequeno (gratuito)
        const modelUrl = 'https://alphacephei.com/vosk/models/vosk-model-small-pt-0.3.zip';
        
        console.log('📦 Carregando modelo português brasileiro...');
        const model = await createModel(modelUrl);
        voskModelRef.current = model;
        
        // Criar recognizer
        const recognizer = await createRecognizer(model, 16000);
        voskRecRef.current = recognizer;
        
        setIsVoskReady(true);
        console.log('✅ Vosk inicializado com sucesso para português brasileiro!');
        
      } catch (error) {
        console.error('❌ Erro ao inicializar Vosk:', error);
        console.log('⚠️ Vosk não disponível - usando fallback');
      }
    };

    initVosk();
  }, []);

  // Processar áudio com Vosk
  const processAudioWithVosk = async (audioBlob: Blob): Promise<string> => {
    if (!isVoskReady || !voskRecRef.current) {
      throw new Error('Vosk não está pronto');
    }

    setIsProcessing(true);
    
    try {
      console.log('🎯 Processando áudio com Vosk...');
      
      // Converter blob para ArrayBuffer
      const arrayBuffer = await audioBlob.arrayBuffer();
      const audioData = new Float32Array(arrayBuffer);
      
      // Processar com Vosk
      voskRecRef.current.acceptWaveform(audioData);
      const result = voskRecRef.current.result();
      
      const transcript = result.text || '';
      console.log('🎯 Vosk transcreveu:', transcript);
      
      return transcript;
      
    } catch (error) {
      console.error('❌ Erro no processamento Vosk:', error);
      throw error;
    } finally {
      setIsProcessing(false);
    }
  };

  // Processar áudio base64 com Vosk
  const processBase64AudioWithVosk = async (audioBase64: string): Promise<string> => {
    try {
      // Converter base64 para blob
      const cleanAudioData = audioBase64.replace(/^data:audio\/[^;]+;base64,/, '');
      const binaryString = atob(cleanAudioData);
      const bytes = new Uint8Array(binaryString.length);
      
      for (let i = 0; i < binaryString.length; i++) {
        bytes[i] = binaryString.charCodeAt(i);
      }
      
      const audioBlob = new Blob([bytes], { type: 'audio/webm' });
      return await processAudioWithVosk(audioBlob);
      
    } catch (error) {
      console.error('❌ Erro ao processar base64 com Vosk:', error);
      throw error;
    }
  };

  return {
    isVoskReady,
    isProcessing,
    processAudioWithVosk,
    processBase64AudioWithVosk
  };
};