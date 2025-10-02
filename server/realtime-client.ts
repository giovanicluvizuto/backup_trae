import { config } from "dotenv";
config(); // Carregar variáveis de ambiente do .env

import OpenAI from "openai";
import { WebSocket } from "ws";
import { storage } from "./storage";

// Health check for OpenAI API key
async function validateOpenAIKey(): Promise<boolean> {
  try {
    if (!process.env.OPENAI_API_KEY) {
      console.error('❌ OPENAI_API_KEY not configured');
      return false;
    }

    const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
    await openai.models.list();
    console.log('✅ OpenAI API key is valid');
    return true;
  } catch (error: any) {
    console.error('❌ OpenAI API key validation failed:', error.message);
    return false;
  }
}

// Using OpenAI Realtime API with gpt-4o-mini-realtime-preview model for Jesus AI
const openai = new OpenAI({ 
  apiKey: process.env.OPENAI_API_KEY 
});

export interface RealtimeConfig {
  model: string;
  voice: string;
  input_audio_format: string;
  output_audio_format: string;
  input_audio_transcription: {
    model: string;
  };
  turn_detection: {
    type: string;
    threshold: number;
    prefix_padding_ms: number;
    silence_duration_ms: number;
  };
  tools: any[];
  temperature: number;
  max_response_output_tokens: number;
  instructions: string;
}

// Create dynamic realtime config from active character
async function createRealtimeConfig(): Promise<RealtimeConfig> {
  const activeCharacter = await storage.getActiveCharacter();
  
  if (!activeCharacter) {
    throw new Error('Nenhum personagem ativo encontrado. Configure um personagem ativo no admin.');
  }
  
  // Map language codes to language names for instructions
  const languageMap: Record<string, string> = {
    'pt-BR': 'português brasileiro',
    'en-US': 'English',
    'es-ES': 'español',
    'fr-FR': 'français', 
    'it-IT': 'italiano'
  };
  
  // Force language based on character's language setting
  const characterLanguage = languageMap[activeCharacter.language] || languageMap['pt-BR'];
  const languageInstruction = `\n\nIMPORTANT: You MUST speak and respond ONLY in ${characterLanguage}. Always use ${characterLanguage} language in all your responses, regardless of any other instructions.`;
  
  const modelToUse = process.env.OPENAI_REALTIME_MODEL || "gpt-4o-mini-realtime-preview"; console.log(" MODELO EM USO:", modelToUse); return {
    model: modelToUse,
    voice: activeCharacter.voiceId,
    input_audio_format: "pcm16",
    output_audio_format: "pcm16",
    input_audio_transcription: {
      model: process.env.OPENAI_WHISPER_MODEL || "whisper-1"
    },
    turn_detection: {
      type: "server_vad",
      threshold: parseFloat(process.env.VAD_THRESHOLD || "0.5"), 
      prefix_padding_ms: parseInt(process.env.VAD_PREFIX_PADDING || "300"),
      silence_duration_ms: parseInt(process.env.VAD_SILENCE_DURATION || "800") 
    },
    tools: [],
    temperature: parseFloat(process.env.OPENAI_TEMPERATURE || "0.7"),
    max_response_output_tokens: parseInt(process.env.OPENAI_MAX_TOKENS || "4096"),
    instructions: activeCharacter.prompt + languageInstruction
  };
}

export class OpenAIRealtimeClient {
  private ws: WebSocket | null = null;
  private isConnected = false;
  private eventHandlers: Map<string, Function[]> = new Map();
  private sessionConfig: RealtimeConfig;
  private sessionId: string | null = null;
  private greetingSent = false; // Controla se a saudação já foi enviada

  constructor(config: Partial<RealtimeConfig> = {}) {
    // sessionConfig will be set during connection when we load settings
    this.sessionConfig = {} as RealtimeConfig;
  }

  async connect(): Promise<void> {
    if (this.isConnected) {
      console.log('❌ OpenAI Realtime: Already connected');
      return;
    }

    // Validate API key before attempting connection
    const isValidKey = await validateOpenAIKey();
    if (!isValidKey) {
      throw new Error('INVALID_API_KEY: Chave OpenAI inválida ou ausente. Verifique as configurações.');
    }

    try {
      console.log('🚀 OpenAI Realtime: Connecting to OpenAI Realtime API...');
      
      // Load dynamic configuration from storage
      this.sessionConfig = await createRealtimeConfig();
      console.log('⚙️ Loaded dynamic settings:', {
        voice: this.sessionConfig.voice,
        promptLength: this.sessionConfig.instructions.length
      });
      
      // Create WebSocket connection to OpenAI Realtime API
      const url = `wss://api.openai.com/v1/realtime?model=${encodeURIComponent(this.sessionConfig.model)}`;
      
      // CRITICAL: OpenAI Realtime API requires 'realtime' subprotocol
      this.ws = new WebSocket(url, 'realtime', {
        headers: {
          "Authorization": `Bearer ${process.env.OPENAI_API_KEY}`,
          "OpenAI-Beta": "realtime=v1"
        }
      });
      
      console.log('🔗 WebSocket created with realtime subprotocol for OpenAI');

      this.ws.onopen = () => {
        console.log('✅ OpenAI Realtime: Connected successfully to wss://api.openai.com');
        console.log('🎯 Realtime subprotocol established with OpenAI');
        this.isConnected = true;
        this.initializeSession();
        this.emit('connected');
      };

      this.ws.onmessage = (event) => {
        try {
          const messageData = typeof event.data === 'string' ? event.data : event.data.toString();
          const data = JSON.parse(messageData);
          console.log('📨 OpenAI Realtime Event:', data.type);
          this.handleRealtimeEvent(data);
        } catch (error) {
          console.error('❌ OpenAI Realtime: Error parsing message:', error);
        }
      };

      this.ws.onclose = (event) => {
        console.log('🔌 OpenAI Realtime: Connection closed:', event.code, event.reason);
        this.isConnected = false;
        this.emit('disconnected', { code: event.code, reason: event.reason });
      };

      this.ws.onerror = (error) => {
        console.error('❌ OpenAI Realtime: WebSocket error:', error.message || 'Connection error');
        this.emit('error', error);
      };

    } catch (error) {
      console.error('❌ OpenAI Realtime: Connection failed:', error);
      throw error;
    }
  }

  private initializeSession(): void {
    console.log('⚙️ OpenAI Realtime: Initializing session - waiting for session.created event...');
    // NOTE: We'll configure the session after receiving session.created event
    // This prevents race conditions with OpenAI's default session config
  }

  private handleRealtimeEvent(event: any): void {
    console.log(`📨 OpenAI Event: ${event.type}`, { 
      timestamp: new Date().toISOString(),
      sessionId: this.sessionId 
    });

    switch (event.type) {
      case 'session.created':
        console.log('✅ OpenAI Realtime: Session created successfully');
        console.log('🆔 Session ID:', event.session.id);
        console.log('⚙️ Session Config:', event.session);
        this.sessionId = event.session.id;
        
        // IMPORTANT: Apply our complete custom configuration immediately after session created
        console.log(`🎵 Applying complete session config - voice: ${this.sessionConfig.voice} (from activeCharacter)`);
        this.send({
          type: "session.update",
          session: {
            voice: this.sessionConfig.voice,
            instructions: this.sessionConfig.instructions,
            temperature: this.sessionConfig.temperature,
            input_audio_format: this.sessionConfig.input_audio_format,
            output_audio_format: this.sessionConfig.output_audio_format,
            input_audio_transcription: this.sessionConfig.input_audio_transcription,
            turn_detection: this.sessionConfig.turn_detection,
            tools: this.sessionConfig.tools,
            max_response_output_tokens: this.sessionConfig.max_response_output_tokens
          }
        });
        
        this.emit('session_created', event.session);
        // NOTE: We'll wait for session.updated confirmation before triggering greeting
        break;
        
      case 'session.updated':
        console.log('⚙️ Session updated with dynamic character instructions');
        console.log('🎭 Character personality configured successfully');
        console.log(`🎵 Voice applied successfully: ${this.sessionConfig.voice}`);
        
        // NOW trigger character greeting after voice is confirmed applied
        if (!this.greetingSent) {
          console.log('🎯 Voice confirmed applied - triggering character greeting...');
          setTimeout(() => {
            this.triggerCharacterGreeting();
          }, 100);
        }
        break;
        
      case 'input_audio_buffer.speech_started':
        console.log('🎤 User started speaking - VAD detected speech');
        this.emit('user_speech_started');
        break;
        
      case 'input_audio_buffer.speech_stopped':
        console.log('🎤 User stopped speaking - VAD detected silence');
        this.emit('user_speech_stopped');
        break;
        
      case 'conversation.item.input_audio_transcription.completed':
        console.log('📝 User transcript completed:', event.transcript);
        this.emit('user_transcript', event.transcript);
        break;
        
      case 'response.audio_transcript.delta':
        console.log('🤖 Character speaking (delta):', event.delta);
        this.emit('character_transcript_delta', event.delta);
        break;
        
      case 'response.audio.delta':
        console.log('🔊 Character audio delta received');
        this.emit('character_audio_delta', event.delta);
        break;
        
      case 'response.done':
        console.log('✅ Character response completed fully');
        this.emit('character_response_done');
        break;
        
      case 'input_audio_buffer.committed':
        console.log('✅ Audio buffer committed - ready for processing');
        this.emit('audio_buffer_committed');
        break;
        
      case 'response.created':
        console.log('✅ Response stream created by OpenAI');
        this.emit('response_created');
        break;
        
      case 'response.output_item.added':
        console.log('📝 Character output item added:', event.item?.type, event.item);
        this.emit('character_output_added', event.item);
        break;
        
      case 'response.content_part.added':
        console.log('📄 Character content part added:', event.part?.type, event.part);
        this.emit('character_content_added', event.part);
        break;
        
      case 'error':
        console.error('❌ OpenAI Realtime Error:', {
          error: event.error,
          timestamp: new Date().toISOString(),
          sessionId: this.sessionId
        });
        this.emit('error', event.error);
        break;
        
      default:
        console.log('📋 OpenAI Realtime unhandled event:', event.type, event);
    }
  }

  send(event: any): void {
    if (!this.isConnected || !this.ws) {
      console.error('❌ OpenAI Realtime: Cannot send - not connected');
      return;
    }

    try {
      console.log('📤 Sending to OpenAI:', event.type);
      this.ws.send(JSON.stringify(event));
    } catch (error) {
      console.error('❌ OpenAI Realtime: Send error:', error);
    }
  }

  // Send audio data from user microphone
  appendInputAudio(audioData: string): void {
    this.send({
      type: "input_audio_buffer.append",
      audio: audioData // base64 PCM16 audio
    });
  }

  // Create manual response (if not using VAD)
  createResponse(): void {
    this.send({
      type: "response.create"
    });
  }

  // Event handling system
  on(event: string, handler: Function): void {
    if (!this.eventHandlers.has(event)) {
      this.eventHandlers.set(event, []);
    }
    this.eventHandlers.get(event)!.push(handler);
  }

  private emit(event: string, data?: any): void {
    const handlers = this.eventHandlers.get(event);
    if (handlers) {
      handlers.forEach(handler => {
        try {
          handler(data);
        } catch (error) {
          console.error(`❌ Event handler error for ${event}:`, error);
        }
      });
    }
  }

  disconnect(): void {
    if (this.ws) {
      this.ws.close();
      this.ws = null;
    }
    this.isConnected = false;
    this.sessionId = null;
    this.greetingSent = false; // Reset flag para permitir nova saudação
    console.log('🔌 OpenAI Realtime: Disconnected');
  }

  get connected(): boolean {
    return this.isConnected;
  }

  // Auto-trigger character greeting after session creation
  private triggerCharacterGreeting(): void {
    if (this.greetingSent) {
      console.log('🙏 Saudação já enviada - aguardando usuário');
      return;
    }
    
    console.log('🙏 Triggering automatic character greeting...');
    
    // Simply create a response to trigger Jesus greeting
    this.send({
      type: "response.create"
    });
    
    this.greetingSent = true; // Marcar que a saudação foi enviada
    console.log('✅ Character greeting triggered - aguardando usuário');
  }

  // Commit audio buffer and create response
  commitAudioAndRespond(): void {
    this.send({
      type: "input_audio_buffer.commit"
    });
    
    this.send({
      type: "response.create"
    });
  }
}

export default OpenAIRealtimeClient;
