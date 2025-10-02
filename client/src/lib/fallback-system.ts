/**
 * Fallback System - Sistema de Fallbacks Robustos
 * Implementa degradação graceful para diferentes cenários de falha:
 * - Falhas de hardware (microfone, áudio)
 * - Incompatibilidades de navegador
 * - Problemas de performance
 * - Erros de rede
 * - Limitações de dispositivo
 */

import { performanceMonitor } from './performance-monitor';
import { deviceTestSuite } from './device-test-suite';

export interface FallbackStrategy {
  id: string;
  name: string;
  description: string;
  priority: number;
  requirements: string[];
  limitations: string[];
  implementation: () => Promise<FallbackImplementation>;
}

export interface FallbackImplementation {
  isAvailable: boolean;
  quality: number; // 0-1, onde 1 é qualidade máxima
  features: string[];
  limitations: string[];
  setup: () => Promise<void>;
  cleanup: () => Promise<void>;
  record: () => Promise<Blob | null>;
  startListening: () => Promise<void>;
  stopListening: () => Promise<void>;
}

export interface FallbackContext {
  error: Error;
  failedStrategy: string;
  deviceCapabilities: any;
  userPreferences: any;
  environmentConditions: any;
}

export interface FallbackResult {
  strategy: FallbackStrategy;
  implementation: FallbackImplementation;
  reason: string;
  degradationLevel: number; // 0-1, onde 0 é sem degradação
}

export class FallbackSystem {
  private strategies: Map<string, FallbackStrategy> = new Map();
  private currentStrategy: FallbackResult | null = null;
  private fallbackHistory: FallbackResult[] = [];
  private maxHistorySize = 20;
  
  // Observadores para mudanças de estratégia
  private observers: ((result: FallbackResult) => void)[] = [];

  constructor() {
    this.initializeStrategies();
  }

  /**
   * Inicializa estratégias de fallback
   */
  private initializeStrategies(): void {
    const strategies: FallbackStrategy[] = [
      {
        id: 'mediarecorder-standard',
        name: 'MediaRecorder Padrão',
        description: 'Gravação usando MediaRecorder com configurações padrão',
        priority: 1,
        requirements: ['MediaRecorder', 'getUserMedia'],
        limitations: [],
        implementation: () => this.createMediaRecorderStandard()
      },
      {
        id: 'mediarecorder-fallback',
        name: 'MediaRecorder Simplificado',
        description: 'MediaRecorder com configurações reduzidas para compatibilidade',
        priority: 2,
        requirements: ['MediaRecorder', 'getUserMedia'],
        limitations: ['Qualidade reduzida', 'Menos formatos suportados'],
        implementation: () => this.createMediaRecorderFallback()
      },
      {
        id: 'webaudio-recorder',
        name: 'Web Audio Recorder',
        description: 'Gravação usando Web Audio API com ScriptProcessorNode',
        priority: 3,
        requirements: ['AudioContext', 'getUserMedia'],
        limitations: ['Maior uso de CPU', 'ScriptProcessorNode deprecated'],
        implementation: () => this.createWebAudioRecorder()
      },
      {
        id: 'webaudio-worklet',
        name: 'Audio Worklet Recorder',
        description: 'Gravação usando AudioWorklet (moderno)',
        priority: 4,
        requirements: ['AudioContext', 'AudioWorklet', 'getUserMedia'],
        limitations: ['Suporte limitado em navegadores antigos'],
        implementation: () => this.createAudioWorkletRecorder()
      },
      {
        id: 'webspeech-api',
        name: 'Web Speech API',
        description: 'Reconhecimento de fala nativo do navegador',
        priority: 5,
        requirements: ['webkitSpeechRecognition'],
        limitations: ['Apenas reconhecimento', 'Dependente de conexão'],
        implementation: () => this.createWebSpeechAPI()
      },
      {
        id: 'manual-input',
        name: 'Entrada Manual',
        description: 'Fallback para entrada de texto manual',
        priority: 10,
        requirements: [],
        limitations: ['Sem áudio', 'Experiência degradada'],
        implementation: () => this.createManualInput()
      }
    ];
    
    strategies.forEach(strategy => {
      this.strategies.set(strategy.id, strategy);
    });
  }

  /**
   * Seleciona melhor estratégia de fallback
   */
  async selectFallbackStrategy(context: FallbackContext): Promise<FallbackResult | null> {
    const capabilities = await deviceTestSuite.detectCapabilities();
    
    // Ordena estratégias por prioridade
    const sortedStrategies = Array.from(this.strategies.values())
      .sort((a, b) => a.priority - b.priority);
    
    for (const strategy of sortedStrategies) {
      // Verifica se a estratégia atende aos requisitos
      if (this.checkRequirements(strategy, capabilities)) {
        try {
          const implementation = await strategy.implementation();
          
          if (implementation.isAvailable) {
            const result: FallbackResult = {
              strategy,
              implementation,
              reason: this.generateFallbackReason(context, strategy),
              degradationLevel: this.calculateDegradationLevel(strategy)
            };
            
            this.recordFallback(result, context);
            return result;
          }
        } catch (error) {
          console.warn(`Falha ao inicializar estratégia ${strategy.id}:`, error);
          continue;
        }
      }
    }
    
    return null; // Nenhuma estratégia disponível
  }

  /**
   * Verifica se estratégia atende aos requisitos
   */
  private checkRequirements(strategy: FallbackStrategy, capabilities: any): boolean {
    return strategy.requirements.every(requirement => {
      switch (requirement) {
        case 'MediaRecorder':
          return capabilities.hasMediaRecorder;
        case 'getUserMedia':
          return capabilities.hasGetUserMedia;
        case 'AudioContext':
          return capabilities.hasAudioContext;
        case 'AudioWorklet':
          return 'AudioWorklet' in window;
        case 'webkitSpeechRecognition':
          return 'webkitSpeechRecognition' in window || 'SpeechRecognition' in window;
        default:
          return true;
      }
    });
  }

  /**
   * Calcula nível de degradação
   */
  private calculateDegradationLevel(strategy: FallbackStrategy): number {
    // Baseado na prioridade e limitações
    const priorityFactor = (strategy.priority - 1) / 10;
    const limitationsFactor = strategy.limitations.length * 0.1;
    
    return Math.min(1, priorityFactor + limitationsFactor);
  }

  /**
   * Gera razão do fallback
   */
  private generateFallbackReason(context: FallbackContext, strategy: FallbackStrategy): string {
    const reasons = [];
    
    if (context.failedStrategy) {
      reasons.push(`Falha em ${context.failedStrategy}`);
    }
    
    if (context.error.message.includes('permission')) {
      reasons.push('Permissão de microfone negada');
    }
    
    if (context.error.message.includes('NotSupported')) {
      reasons.push('Recurso não suportado');
    }
    
    reasons.push(`Usando ${strategy.name}`);
    
    return reasons.join('; ');
  }

  /**
   * Registra uso de fallback
   */
  private recordFallback(result: FallbackResult, context: FallbackContext): void {
    this.currentStrategy = result;
    this.fallbackHistory.push(result);
    
    // Mantém histórico limitado
    if (this.fallbackHistory.length > this.maxHistorySize) {
      this.fallbackHistory.shift();
    }
    
    // Registra métricas
    performanceMonitor.recordEvent({
      type: 'fallback_activated',
      timestamp: Date.now(),
      data: {
        strategyId: result.strategy.id,
        strategyName: result.strategy.name,
        degradationLevel: result.degradationLevel,
        reason: result.reason,
        error: context.error.message,
        failedStrategy: context.failedStrategy
      }
    });
    
    // Notifica observadores
    this.observers.forEach(observer => {
      try {
        observer(result);
      } catch (error) {
        console.warn('Erro ao notificar observador de fallback:', error);
      }
    });
  }

  // Implementações das estratégias

  /**
   * MediaRecorder padrão
   */
  private async createMediaRecorderStandard(): Promise<FallbackImplementation> {
    let mediaRecorder: MediaRecorder | null = null;
    let stream: MediaStream | null = null;
    let chunks: Blob[] = [];

    return {
      isAvailable: 'MediaRecorder' in window,
      quality: 1.0,
      features: ['Gravação de alta qualidade', 'Múltiplos formatos'],
      limitations: [],
      
      setup: async () => {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            sampleRate: 44100,
            channelCount: 1,
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          }
        });
      },
      
      cleanup: async () => {
        if (mediaRecorder && mediaRecorder.state !== 'inactive') {
          mediaRecorder.stop();
        }
        if (stream) {
          stream.getTracks().forEach(track => track.stop());
        }
        chunks = [];
      },
      
      record: async () => {
        if (!stream) throw new Error('Stream não inicializado');
        
        return new Promise((resolve, reject) => {
          try {
            mediaRecorder = new MediaRecorder(stream, {
              mimeType: 'audio/webm;codecs=opus'
            });
            
            mediaRecorder.ondataavailable = (event) => {
              if (event.data.size > 0) {
                chunks.push(event.data);
              }
            };
            
            mediaRecorder.onstop = () => {
              const blob = new Blob(chunks, { type: 'audio/webm' });
              chunks = [];
              resolve(blob);
            };
            
            mediaRecorder.onerror = (error) => {
              reject(error);
            };
            
            mediaRecorder.start();
            
            // Para automaticamente após 30 segundos
            setTimeout(() => {
              if (mediaRecorder && mediaRecorder.state === 'recording') {
                mediaRecorder.stop();
              }
            }, 30000);
            
          } catch (error) {
            reject(error);
          }
        });
      },
      
      startListening: async () => {
        // Implementação para escuta contínua
      },
      
      stopListening: async () => {
        // Para escuta contínua
      }
    };
  }

  /**
   * MediaRecorder simplificado
   */
  private async createMediaRecorderFallback(): Promise<FallbackImplementation> {
    let mediaRecorder: MediaRecorder | null = null;
    let stream: MediaStream | null = null;
    let chunks: Blob[] = [];

    return {
      isAvailable: 'MediaRecorder' in window,
      quality: 0.7,
      features: ['Gravação básica', 'Compatibilidade ampla'],
      limitations: ['Qualidade reduzida', 'Menos opções'],
      
      setup: async () => {
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            sampleRate: 16000,
            channelCount: 1
          }
        });
      },
      
      cleanup: async () => {
        if (mediaRecorder && mediaRecorder.state !== 'inactive') {
          mediaRecorder.stop();
        }
        if (stream) {
          stream.getTracks().forEach(track => track.stop());
        }
        chunks = [];
      },
      
      record: async () => {
        if (!stream) throw new Error('Stream não inicializado');
        
        return new Promise((resolve, reject) => {
          try {
            // Tenta diferentes tipos MIME
            const mimeTypes = [
              'audio/webm',
              'audio/mp4',
              'audio/ogg',
              'audio/wav'
            ];
            
            let selectedMimeType = '';
            for (const mimeType of mimeTypes) {
              if (MediaRecorder.isTypeSupported(mimeType)) {
                selectedMimeType = mimeType;
                break;
              }
            }
            
            mediaRecorder = new MediaRecorder(stream, 
              selectedMimeType ? { mimeType: selectedMimeType } : undefined
            );
            
            mediaRecorder.ondataavailable = (event) => {
              if (event.data.size > 0) {
                chunks.push(event.data);
              }
            };
            
            mediaRecorder.onstop = () => {
              const blob = new Blob(chunks, { type: selectedMimeType || 'audio/webm' });
              chunks = [];
              resolve(blob);
            };
            
            mediaRecorder.onerror = (error) => {
              reject(error);
            };
            
            mediaRecorder.start();
            
          } catch (error) {
            reject(error);
          }
        });
      },
      
      startListening: async () => {},
      stopListening: async () => {}
    };
  }

  /**
   * Web Audio Recorder (ScriptProcessorNode)
   */
  private async createWebAudioRecorder(): Promise<FallbackImplementation> {
    let audioContext: AudioContext | null = null;
    let stream: MediaStream | null = null;
    let processor: ScriptProcessorNode | null = null;
    let source: MediaStreamAudioSourceNode | null = null;
    let audioData: Float32Array[] = [];

    return {
      isAvailable: 'AudioContext' in window || 'webkitAudioContext' in window,
      quality: 0.8,
      features: ['Processamento em tempo real', 'Controle fino'],
      limitations: ['Maior uso de CPU', 'ScriptProcessorNode deprecated'],
      
      setup: async () => {
        const AudioContext = window.AudioContext || (window as any).webkitAudioContext;
        audioContext = new AudioContext();
        
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            sampleRate: audioContext.sampleRate,
            channelCount: 1
          }
        });
        
        source = audioContext.createMediaStreamSource(stream);
        processor = audioContext.createScriptProcessor(4096, 1, 1);
        
        processor.onaudioprocess = (event) => {
          const inputData = event.inputBuffer.getChannelData(0);
          audioData.push(new Float32Array(inputData));
        };
      },
      
      cleanup: async () => {
        if (processor) {
          processor.disconnect();
        }
        if (source) {
          source.disconnect();
        }
        if (audioContext) {
          await audioContext.close();
        }
        if (stream) {
          stream.getTracks().forEach(track => track.stop());
        }
        audioData = [];
      },
      
      record: async () => {
        if (!audioContext || !source || !processor) {
          throw new Error('Web Audio não inicializado');
        }
        
        return new Promise((resolve) => {
          audioData = [];
          
          source!.connect(processor!);
          processor!.connect(audioContext!.destination);
          
          setTimeout(() => {
            processor!.disconnect();
            source!.disconnect();
            
            // Converte Float32Array para WAV
            const blob = this.float32ArrayToWav(audioData, audioContext!.sampleRate);
            resolve(blob);
          }, 5000); // Grava por 5 segundos
        });
      },
      
      startListening: async () => {
        if (source && processor && audioContext) {
          source.connect(processor);
          processor.connect(audioContext.destination);
        }
      },
      
      stopListening: async () => {
        if (processor && source) {
          processor.disconnect();
          source.disconnect();
        }
      }
    };
  }

  /**
   * Audio Worklet Recorder
   */
  private async createAudioWorkletRecorder(): Promise<FallbackImplementation> {
    let audioContext: AudioContext | null = null;
    let stream: MediaStream | null = null;
    let workletNode: AudioWorkletNode | null = null;
    let source: MediaStreamAudioSourceNode | null = null;

    return {
      isAvailable: 'AudioWorklet' in window,
      quality: 0.9,
      features: ['Processamento moderno', 'Baixa latência'],
      limitations: ['Suporte limitado'],
      
      setup: async () => {
        audioContext = new AudioContext();
        
        // Carrega worklet (seria necessário criar o arquivo)
        try {
          await audioContext.audioWorklet.addModule('/audio-recorder-worklet.js');
        } catch (error) {
          throw new Error('AudioWorklet não disponível');
        }
        
        stream = await navigator.mediaDevices.getUserMedia({
          audio: {
            sampleRate: audioContext.sampleRate,
            channelCount: 1
          }
        });
        
        source = audioContext.createMediaStreamSource(stream);
        workletNode = new AudioWorkletNode(audioContext, 'audio-recorder-processor');
      },
      
      cleanup: async () => {
        if (workletNode) {
          workletNode.disconnect();
        }
        if (source) {
          source.disconnect();
        }
        if (audioContext) {
          await audioContext.close();
        }
        if (stream) {
          stream.getTracks().forEach(track => track.stop());
        }
      },
      
      record: async () => {
        throw new Error('AudioWorklet recording não implementado');
      },
      
      startListening: async () => {},
      stopListening: async () => {}
    };
  }

  /**
   * Web Speech API
   */
  private async createWebSpeechAPI(): Promise<FallbackImplementation> {
    const SpeechRecognition = window.SpeechRecognition || (window as any).webkitSpeechRecognition;
    let recognition: any = null;

    return {
      isAvailable: !!SpeechRecognition,
      quality: 0.6,
      features: ['Reconhecimento nativo', 'Sem processamento local'],
      limitations: ['Apenas reconhecimento', 'Requer conexão'],
      
      setup: async () => {
        recognition = new SpeechRecognition();
        recognition.continuous = true;
        recognition.interimResults = true;
        recognition.lang = 'pt-BR';
      },
      
      cleanup: async () => {
        if (recognition) {
          recognition.stop();
        }
      },
      
      record: async () => {
        return null; // Web Speech API não grava, apenas reconhece
      },
      
      startListening: async () => {
        if (recognition) {
          recognition.start();
        }
      },
      
      stopListening: async () => {
        if (recognition) {
          recognition.stop();
        }
      }
    };
  }

  /**
   * Entrada manual (último recurso)
   */
  private async createManualInput(): Promise<FallbackImplementation> {
    return {
      isAvailable: true,
      quality: 0.1,
      features: ['Sempre disponível'],
      limitations: ['Sem áudio', 'Experiência muito degradada'],
      
      setup: async () => {
        // Nada a configurar
      },
      
      cleanup: async () => {
        // Nada a limpar
      },
      
      record: async () => {
        return null; // Entrada manual não grava
      },
      
      startListening: async () => {
        // Mostra interface de entrada manual
      },
      
      stopListening: async () => {
        // Esconde interface
      }
    };
  }

  /**
   * Converte Float32Array para WAV
   */
  private float32ArrayToWav(audioData: Float32Array[], sampleRate: number): Blob {
    const length = audioData.reduce((acc, arr) => acc + arr.length, 0);
    const buffer = new ArrayBuffer(44 + length * 2);
    const view = new DataView(buffer);
    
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
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    writeString(36, 'data');
    view.setUint32(40, length * 2, true);
    
    // Dados de áudio
    let offset = 44;
    for (const chunk of audioData) {
      for (let i = 0; i < chunk.length; i++) {
        const sample = Math.max(-1, Math.min(1, chunk[i]));
        view.setInt16(offset, sample * 0x7FFF, true);
        offset += 2;
      }
    }
    
    return new Blob([buffer], { type: 'audio/wav' });
  }

  // Métodos públicos

  /**
   * Obtém estratégia atual
   */
  getCurrentStrategy(): FallbackResult | null {
    return this.currentStrategy;
  }

  /**
   * Obtém histórico de fallbacks
   */
  getFallbackHistory(): FallbackResult[] {
    return [...this.fallbackHistory];
  }

  /**
   * Obtém estratégias disponíveis
   */
  getAvailableStrategies(): FallbackStrategy[] {
    return Array.from(this.strategies.values());
  }

  /**
   * Testa disponibilidade de estratégias
   */
  async testStrategies(): Promise<{ [key: string]: boolean }> {
    const results: { [key: string]: boolean } = {};
    const capabilities = await deviceTestSuite.detectCapabilities();
    
    for (const [id, strategy] of this.strategies) {
      try {
        const available = this.checkRequirements(strategy, capabilities);
        if (available) {
          const implementation = await strategy.implementation();
          results[id] = implementation.isAvailable;
        } else {
          results[id] = false;
        }
      } catch (error) {
        results[id] = false;
      }
    }
    
    return results;
  }

  /**
   * Adiciona observador
   */
  addObserver(observer: (result: FallbackResult) => void): void {
    this.observers.push(observer);
  }

  /**
   * Remove observador
   */
  removeObserver(observer: (result: FallbackResult) => void): void {
    const index = this.observers.indexOf(observer);
    if (index > -1) {
      this.observers.splice(index, 1);
    }
  }

  /**
   * Gera relatório de fallbacks
   */
  generateReport(): any {
    const strategyUsage = this.fallbackHistory.reduce((acc, result) => {
      acc[result.strategy.id] = (acc[result.strategy.id] || 0) + 1;
      return acc;
    }, {} as { [key: string]: number });
    
    const avgDegradation = this.fallbackHistory.length > 0 
      ? this.fallbackHistory.reduce((sum, result) => sum + result.degradationLevel, 0) / this.fallbackHistory.length
      : 0;
    
    return {
      currentStrategy: this.currentStrategy,
      totalFallbacks: this.fallbackHistory.length,
      strategyUsage,
      averageDegradation: avgDegradation,
      mostUsedStrategy: Object.entries(strategyUsage)
        .sort(([,a], [,b]) => b - a)[0]?.[0] || null,
      recentFallbacks: this.fallbackHistory.slice(-5)
    };
  }
}

// Instância singleton
export const fallbackSystem = new FallbackSystem();