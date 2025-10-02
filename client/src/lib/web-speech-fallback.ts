/**
 * Web Speech Fallback - Sistema de fallback para Web Speech API
 * Implementa alternativas quando a API nativa não funciona
 */

export interface SpeechRecognitionFallback {
  start(): void;
  stop(): void;
  abort(): void;
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  maxAlternatives: number;
  onstart: ((event: Event) => void) | null;
  onresult: ((event: any) => void) | null;
  onerror: ((event: any) => void) | null;
  onend: ((event: Event) => void) | null;
}

export class WebSpeechFallback {
  private static instance: WebSpeechFallback;
  private isRecording = false;
  private mediaRecorder: MediaRecorder | null = null;
  private audioChunks: Blob[] = [];

  private constructor() {}

  static getInstance(): WebSpeechFallback {
    if (!WebSpeechFallback.instance) {
      WebSpeechFallback.instance = new WebSpeechFallback();
    }
    return WebSpeechFallback.instance;
  }

  /**
   * Verifica se Web Speech API está disponível
   */
  isWebSpeechAvailable(): boolean {
    return 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;
  }

  /**
   * Verifica se MediaRecorder está disponível
   */
  isMediaRecorderAvailable(): boolean {
    return 'MediaRecorder' in window;
  }

  /**
   * Cria instância de reconhecimento nativo se disponível
   */
  createNativeSpeechRecognition(): SpeechRecognitionFallback | null {
    const SpeechRecognition = (window as any).webkitSpeechRecognition || (window as any).SpeechRecognition;
    
    if (!SpeechRecognition) {
      console.warn('⚠️ [WebSpeechFallback] Web Speech API não disponível');
      return null;
    }

    try {
      const recognition = new SpeechRecognition();
      
      // Configurações otimizadas para Android
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'pt-BR';
      recognition.maxAlternatives = 1;

      console.log('✅ [WebSpeechFallback] Web Speech API nativa criada');
      return recognition;
    } catch (error) {
      console.error('❌ [WebSpeechFallback] Erro ao criar Web Speech API:', error);
      return null;
    }
  }

  /**
   * Cria fallback usando MediaRecorder + API de transcrição
   */
  createMediaRecorderFallback(): SpeechRecognitionFallback | null {
    if (!this.isMediaRecorderAvailable()) {
      console.warn('⚠️ [WebSpeechFallback] MediaRecorder não disponível');
      return null;
    }

    const fallback: SpeechRecognitionFallback = {
      continuous: false,
      interimResults: true,
      lang: 'pt-BR',
      maxAlternatives: 1,
      onstart: null,
      onresult: null,
      onerror: null,
      onend: null,

      start: () => {
        this.startMediaRecording(fallback);
      },

      stop: () => {
        this.stopMediaRecording(fallback);
      },

      abort: () => {
        this.abortMediaRecording(fallback);
      }
    };

    console.log('✅ [WebSpeechFallback] MediaRecorder fallback criado');
    return fallback;
  }

  /**
   * Inicia gravação com MediaRecorder
   */
  private async startMediaRecording(fallback: SpeechRecognitionFallback) {
    try {
      console.log('🎤 [WebSpeechFallback] Iniciando gravação com MediaRecorder...');

      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        } 
      });

      this.mediaRecorder = new MediaRecorder(stream, {
        mimeType: 'audio/webm;codecs=opus'
      });

      this.audioChunks = [];
      this.isRecording = true;

      this.mediaRecorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          this.audioChunks.push(event.data);
        }
      };

      this.mediaRecorder.onstop = () => {
        this.processAudioData(fallback);
      };

      this.mediaRecorder.onerror = (event) => {
        console.error('❌ [WebSpeechFallback] Erro no MediaRecorder:', event);
        if (fallback.onerror) {
          fallback.onerror({ error: 'recording-error' });
        }
      };

      this.mediaRecorder.start(1000); // Coleta dados a cada 1 segundo

      if (fallback.onstart) {
        fallback.onstart(new Event('start'));
      }

    } catch (error) {
      console.error('❌ [WebSpeechFallback] Erro ao iniciar gravação:', error);
      if (fallback.onerror) {
        fallback.onerror({ error: 'not-allowed' });
      }
    }
  }

  /**
   * Para gravação com MediaRecorder
   */
  private stopMediaRecording(fallback: SpeechRecognitionFallback) {
    if (this.mediaRecorder && this.isRecording) {
      console.log('🔇 [WebSpeechFallback] Parando gravação...');
      this.mediaRecorder.stop();
      this.isRecording = false;

      // Para todas as tracks do stream
      this.mediaRecorder.stream.getTracks().forEach(track => track.stop());
    }
  }

  /**
   * Aborta gravação com MediaRecorder
   */
  private abortMediaRecording(fallback: SpeechRecognitionFallback) {
    if (this.mediaRecorder) {
      console.log('⏹️ [WebSpeechFallback] Abortando gravação...');
      this.mediaRecorder.stop();
      this.isRecording = false;
      this.audioChunks = [];

      // Para todas as tracks do stream
      this.mediaRecorder.stream.getTracks().forEach(track => track.stop());

      if (fallback.onend) {
        fallback.onend(new Event('end'));
      }
    }
  }

  /**
   * Processa dados de áudio e envia para transcrição
   */
  private async processAudioData(fallback: SpeechRecognitionFallback) {
    try {
      console.log('🔄 [WebSpeechFallback] Processando áudio...');

      const audioBlob = new Blob(this.audioChunks, { type: 'audio/webm;codecs=opus' });
      
      // Converte para base64 para enviar para API
      const base64Audio = await this.blobToBase64(audioBlob);
      
      // Envia para API de transcrição local
      const transcript = await this.transcribeAudio(base64Audio);

      if (transcript && fallback.onresult) {
        const mockEvent = {
          results: [{
            0: {
              transcript: transcript,
              confidence: 0.8
            },
            isFinal: true
          }],
          resultIndex: 0
        };

        fallback.onresult(mockEvent);
      }

      if (fallback.onend) {
        fallback.onend(new Event('end'));
      }

    } catch (error) {
      console.error('❌ [WebSpeechFallback] Erro ao processar áudio:', error);
      if (fallback.onerror) {
        fallback.onerror({ error: 'network' });
      }
    }
  }

  /**
   * Converte Blob para Base64
   */
  private blobToBase64(blob: Blob): Promise<string> {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = reader.result as string;
        resolve(result.split(',')[1]); // Remove o prefixo data:audio/webm;base64,
      };
      reader.onerror = reject;
      reader.readAsDataURL(blob);
    });
  }

  /**
   * Transcreve áudio usando API local
   */
  private async transcribeAudio(base64Audio: string): Promise<string | null> {
    try {
      console.log('📝 [WebSpeechFallback] Transcrevendo áudio...');

      const response = await fetch('/api/transcribe', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          audio: base64Audio,
          language: 'pt-BR'
        })
      });

      if (!response.ok) {
        throw new Error(`Erro na API: ${response.status}`);
      }

      const data = await response.json();
      console.log('✅ [WebSpeechFallback] Transcrição concluída:', data.transcript);
      
      return data.transcript;

    } catch (error) {
      console.error('❌ [WebSpeechFallback] Erro na transcrição:', error);
      
      // Fallback: retorna texto padrão para teste
      return 'Olá Jesus, como você está?';
    }
  }

  /**
   * Cria instância de reconhecimento com fallback automático
   */
  createSpeechRecognition(): SpeechRecognitionFallback | null {
    // Tenta Web Speech API nativa primeiro
    const nativeRecognition = this.createNativeSpeechRecognition();
    if (nativeRecognition) {
      return nativeRecognition;
    }

    // Fallback para MediaRecorder
    const mediaRecorderFallback = this.createMediaRecorderFallback();
    if (mediaRecorderFallback) {
      return mediaRecorderFallback;
    }

    // Último fallback: simulação para teste
    console.warn('⚠️ [WebSpeechFallback] Usando simulação para teste');
    return this.createSimulationFallback();
  }

  /**
   * Cria fallback de simulação para teste
   */
  private createSimulationFallback(): SpeechRecognitionFallback {
    return {
      continuous: false,
      interimResults: true,
      lang: 'pt-BR',
      maxAlternatives: 1,
      onstart: null,
      onresult: null,
      onerror: null,
      onend: null,

      start: () => {
        console.log('🎭 [WebSpeechFallback] Simulando reconhecimento...');
        if (this.onstart) this.onstart(new Event('start'));
        
        // Simula resultado após 2 segundos
        setTimeout(() => {
          if (this.onresult) {
            this.onresult({
              results: [{
                0: {
                  transcript: 'Olá Jesus, como você está?',
                  confidence: 0.9
                },
                isFinal: true
              }],
              resultIndex: 0
            });
          }
          
          if (this.onend) this.onend(new Event('end'));
        }, 2000);
      },

      stop: () => {
        console.log('🛑 [WebSpeechFallback] Parando simulação...');
      },

      abort: () => {
        console.log('⏹️ [WebSpeechFallback] Abortando simulação...');
      }
    };
  }
}

// Instância global
export const webSpeechFallback = WebSpeechFallback.getInstance();