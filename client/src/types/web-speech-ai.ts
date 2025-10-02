/**
 * Tipos para Web Speech AI
 */

export interface WebSpeechAIState {
  // Estados de conexão
  isConnected: boolean;
  isInitializing: boolean;
  
  // Estados de áudio
  isListening: boolean;
  isSpeaking: boolean;
  isMuted: boolean;
  
  // Transcrições
  userTranscript: string;
  jesusTranscript: string;
  
  // Controle de sessão
  sessionId: string;
  
  // Erros e status
  error: string | null;
  lastActivity: Date | null;
  
  // Métricas
  responseTime: number;
  confidence: number;
}

export interface WebSpeechAIConfig {
  language: string;
  voiceGender: 'male' | 'female';
  speechRate: number;
  speechPitch: number;
  autoStart: boolean;
  maxSilenceTime: number;
  jesusPersona: string;
}

export const DEFAULT_WEB_SPEECH_AI_CONFIG: WebSpeechAIConfig = {
  language: 'pt-BR',
  voiceGender: 'male',
  speechRate: 0.9,
  speechPitch: 1.0,
  autoStart: true,
  maxSilenceTime: 3000,
  jesusPersona: 'Jesus Cristo compassivo e amoroso'
};