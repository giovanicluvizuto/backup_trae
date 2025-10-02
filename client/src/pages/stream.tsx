import { useState, useEffect, useRef } from "react";
import { Mic, Square, Play, Settings } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useSpeech } from "@/hooks/use-speech";
import VideoAvatar from "@/components/video-avatar";
import { useQuery } from '@tanstack/react-query';
import { Settings as SettingsType } from '@shared/schema-sqlite';

interface Message {
  id: string;
  content: string;
  sender: 'user' | 'ai';
  timestamp: Date;
  isStreaming?: boolean;
}

interface GoogleVoice {
  name: string;
  languageCodes: string[];
  ssmlGender: string;
  naturalSampleRateHertz: number;
  provider: string;
}

// Declarações globais para ResponsiveVoice
declare global {
  interface Window {
    responsiveVoice?: {
      speak: (text: string, voice: string, options?: {
        pitch?: number;
        rate?: number;
        volume?: number;
        onstart?: () => void;
        onend?: () => void;
        onerror?: () => void;
      }) => void;
      cancel: () => void;
    };
  }
}

export default function StreamPage() {
  const [input, setInput] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const [isStreaming, setIsStreaming] = useState(false);
  const [socket, setSocket] = useState<WebSocket | null>(null);
  const [streamingMessage, setStreamingMessage] = useState("");
  const [voiceMode, setVoiceMode] = useState(false); // Voice mode off by default
  const [selectedVoice, setSelectedVoice] = useState("");
  const [showVoicePanel, setShowVoicePanel] = useState(false);
  const [customPrompt, setCustomPrompt] = useState("");
  const [lastMessageType, setLastMessageType] = useState<'voice' | 'text'>('text');
  const [isProcessingMessage, setIsProcessingMessage] = useState(false);
  const [isAISpeaking, setIsAISpeaking] = useState(false);
  const [currentAIResponse, setCurrentAIResponse] = useState("");
  const [conversationStarted, setConversationStarted] = useState(false);
  const [intelligentListeningEnabled, setIntelligentListeningEnabled] = useState(true);
  const [isPlayingPreview, setIsPlayingPreview] = useState(false);
  const [availableVoices, setAvailableVoices] = useState<GoogleVoice[]>([]);
  const [isLoadingVoices, setIsLoadingVoices] = useState(true);
  const [systemStatus, setSystemStatus] = useState<'normal' | 'unstable' | 'error'>('normal');
  const [statusMessage, setStatusMessage] = useState('');
  
  // Fetch dynamic settings for the character (public endpoint)
  const { data: settings, isLoading: isLoadingSettings } = useQuery<SettingsType>({
    queryKey: ['/api/settings/public'],
    // Usando configurações padrão do queryClient para evitar conflitos
  });

  // Get the active character based on currentCharacterId or isActive flag
  const activeCharacter = settings 
    ? (settings.characters?.find(c => c.id === settings.currentCharacterId) || 
       settings.characters?.find(c => c.isActive) || 
       settings.characters?.[0])
    : undefined;
  
  // Real-time Performance Monitor State
  const [performanceMetrics, setPerformanceMetrics] = useState({
    speechRecognitionLatency: 0,
    aiResponseTime: 0,
    audioSynthesisLatency: 0,
    totalInteractionTime: 0,
    conversationTurns: 0,
    averageResponseTime: 0,
    voiceQualityScore: 100,
    lastInteractionAt: null as Date | null,
    wordsPerMinute: 0,
    errorRate: 0
  });
  
  const [showPerformanceMonitor, setShowPerformanceMonitor] = useState(false);
  
  const inputRef = useRef<HTMLInputElement>(null);
  const outputRef = useRef<HTMLDivElement>(null);
  const lastProcessedTranscript = useRef<string>("");
  const processingTimeout = useRef<NodeJS.Timeout | null>(null);
  const listeningResetTimer = useRef<NodeJS.Timeout | null>(null);
  
  // Performance tracking refs
  const performanceTimers = useRef({
    speechStartTime: 0,
    speechEndTime: 0,
    aiRequestTime: 0,
    aiResponseTime: 0,
    audioStartTime: 0,
    audioEndTime: 0,
    interactionStartTime: 0,
    wordCount: 0,
    errorCount: 0
  });
  const consecutiveFailures = useRef<number>(0);
  const lastSuccessfulInteraction = useRef<Date>(new Date());
  const voiceModeRef = useRef<boolean>(false);
  const conversationStartedRef = useRef<boolean>(false);
  const conversationRhythm = useRef<{
    responseCount: number;
    avgResponseTime: number;
    lastResponseTime: number;
    userSpeechSpeed: 'slow' | 'normal' | 'fast';
  }>({
    responseCount: 0,
    avgResponseTime: 0,
    lastResponseTime: Date.now(),
    userSpeechSpeed: 'normal'
  });
  
  const { 
    startListening, 
    stopListening, 
    isListening, 
    transcript,
    audioData,
    isSupported: speechSupported,
    isUnstable
  } = useSpeech();
  
  // Performance monitoring functions
  const updatePerformanceMetrics = (updates: Partial<typeof performanceMetrics>) => {
    setPerformanceMetrics(prev => {
      const newMetrics = { ...prev, ...updates };
      
      // Calculate rolling averages
      if (updates.aiResponseTime && prev.conversationTurns > 0) {
        newMetrics.averageResponseTime = Math.round(
          (prev.averageResponseTime * prev.conversationTurns + updates.aiResponseTime) / 
          (prev.conversationTurns + 1)
        );
      }
      
      // Calculate error rate
      if (performanceTimers.current.errorCount > 0) {
        newMetrics.errorRate = Math.round((performanceTimers.current.errorCount / Math.max(1, prev.conversationTurns)) * 100);
      }
      
      // Calculate voice quality score based on latency and errors
      const latencyScore = Math.max(0, 100 - (newMetrics.totalInteractionTime / 50));
      const errorScore = Math.max(0, 100 - newMetrics.errorRate * 2);
      newMetrics.voiceQualityScore = Math.round((latencyScore + errorScore) / 2);
      
      return newMetrics;
    });
  };
  
  const startPerformanceTracking = () => {
    performanceTimers.current.interactionStartTime = Date.now();
    performanceTimers.current.speechStartTime = Date.now();
    console.log('📊 Performance tracking started');
  };
  
  const trackSpeechEnd = () => {
    performanceTimers.current.speechEndTime = Date.now();
    const speechLatency = performanceTimers.current.speechEndTime - performanceTimers.current.speechStartTime;
    
    updatePerformanceMetrics({
      speechRecognitionLatency: speechLatency,
      lastInteractionAt: new Date()
    });
    
    console.log(`📊 Speech recognition latency: ${speechLatency}ms`);
  };
  
  const trackAIResponse = () => {
    performanceTimers.current.aiRequestTime = Date.now();
    console.log('📊 AI response tracking started');
  };
  
  const trackAIResponseComplete = () => {
    performanceTimers.current.aiResponseTime = Date.now();
    const aiLatency = performanceTimers.current.aiResponseTime - performanceTimers.current.aiRequestTime;
    
    updatePerformanceMetrics({
      aiResponseTime: aiLatency,
      conversationTurns: performanceMetrics.conversationTurns + 1
    });
    
    console.log(`📊 AI response time: ${aiLatency}ms`);
  };
  
  const trackAudioSynthesis = () => {
    performanceTimers.current.audioStartTime = Date.now();
    console.log('📊 Audio synthesis tracking started');
  };
  
  const trackAudioComplete = () => {
    performanceTimers.current.audioEndTime = Date.now();
    const audioLatency = performanceTimers.current.audioEndTime - performanceTimers.current.audioStartTime;
    const totalTime = performanceTimers.current.audioEndTime - performanceTimers.current.interactionStartTime;
    
    updatePerformanceMetrics({
      audioSynthesisLatency: audioLatency,
      totalInteractionTime: totalTime
    });
    
    console.log(`📊 Audio synthesis latency: ${audioLatency}ms`);
    console.log(`📊 Total interaction time: ${totalTime}ms`);
  };

  // Carregar vozes nativas do navegador (funciona em Windows, Android, iOS)
  useEffect(() => {
    const loadNativeVoices = () => {
      setIsLoadingVoices(true);
      console.log('🔄 Carregando vozes nativas do navegador...');
      
      const loadSystemVoices = () => {
        const voices = speechSynthesis.getVoices();
        console.log(`📋 Total de vozes encontradas: ${voices.length}`);
        
        // Filtrar vozes para português brasileiro e outras opções compatíveis
        const portugalVoices = voices.filter(voice => 
          voice.lang === 'pt-BR' || 
          voice.lang === 'pt-PT' ||
          (voice.name.toLowerCase().includes('portuguese') && voice.name.toLowerCase().includes('brazil')) ||
          (voice.name.toLowerCase().includes('português') && voice.name.toLowerCase().includes('brasil')) ||
          voice.lang.includes('pt')
        );
        
        // Se não encontrar vozes portuguesas, usar inglês como backup
        const allUsableVoices = portugalVoices.length > 0 ? portugalVoices : 
          voices.filter(voice => voice.lang.includes('en'));
        
        if (allUsableVoices.length > 0) {
          const formattedVoices = allUsableVoices.map(voice => ({
            name: voice.name,
            languageCodes: [voice.lang],
            ssmlGender: detectGender(voice.name),
            naturalSampleRateHertz: 22050,
            provider: detectProvider(voice.name)
          }));
          
          // Organizar: masculinas brasileiras primeiro, depois femininas brasileiras, depois outras
          const brazilianMale = formattedVoices.filter(voice => 
            voice.languageCodes[0] === 'pt-BR' && voice.ssmlGender === 'MALE'
          );
          const brazilianFemale = formattedVoices.filter(voice => 
            voice.languageCodes[0] === 'pt-BR' && voice.ssmlGender === 'FEMALE'
          );
          const others = formattedVoices.filter(voice => 
            voice.languageCodes[0] !== 'pt-BR'
          );
          
          const organizedVoices = [...brazilianMale, ...brazilianFemale, ...others];
          setAvailableVoices(organizedVoices);
          console.log(`✅ ${organizedVoices.length} vozes carregadas e organizadas`);
          
          // Selecionar voz padrão
          const defaultVoice = brazilianMale[0] || brazilianFemale[0] || organizedVoices[0];
          
          if (defaultVoice) {
            setSelectedVoice(defaultVoice.name);
            console.log(`🎯 Voz padrão selecionada: ${defaultVoice.name}`);
          }
        } else {
          console.log('❌ Nenhuma voz compatível encontrada');
        }
        setIsLoadingVoices(false);
      };

      // Detectar gênero da voz baseado no nome
      const detectGender = (voiceName: string): string => {
        const name = voiceName.toLowerCase();
        const femaleKeywords = ['female', 'feminina', 'woman', 'maria', 'francisca', 'ana', 'helena', 'luciana', 'samantha', 'susan', 'karen', 'monica', 'zira'];
        const maleKeywords = ['male', 'masculina', 'man', 'daniel', 'antonio', 'carlos', 'felipe', 'david', 'alex', 'mark', 'rishi'];
        
        if (femaleKeywords.some(keyword => name.includes(keyword))) return 'FEMALE';
        if (maleKeywords.some(keyword => name.includes(keyword))) return 'MALE';
        return 'MALE'; // Default
      };

      // Detectar provider baseado no nome
      const detectProvider = (voiceName: string): string => {
        const name = voiceName.toLowerCase();
        if (name.includes('microsoft')) return 'Microsoft';
        if (name.includes('google')) return 'Google';
        if (name.includes('apple')) return 'Apple';
        if (name.includes('samsung')) return 'Samsung';
        return 'Sistema';
      };

      // Carregar vozes imediatamente se já estiverem disponíveis
      if (speechSynthesis.getVoices().length > 0) {
        loadSystemVoices();
      } else {
        // Aguardar evento de carregamento das vozes
        speechSynthesis.addEventListener('voiceschanged', loadSystemVoices);
        // Timeout como fallback
        setTimeout(loadSystemVoices, 1000);
      }
    };

    loadNativeVoices();
  }, []);

  // Função para reproduzir preview das vozes do sistema
  const playVoicePreview = async (voiceName: string) => {
    if (isPlayingPreview) return;
    
    setIsPlayingPreview(true);
    console.log(`🎵 Testing voice: ${voiceName}`);
    
    // Parar qualquer fala anterior
    if ('speechSynthesis' in window) {
      speechSynthesis.cancel();
    }
    
    const previewText = "Olá! Esta é uma prévia da minha voz. Como você está hoje?";
    
    // Todas as vozes agora usam o navegador (100% gratuito)
    playBrowserVoice(voiceName, previewText);
  };

  const playBrowserVoice = (voiceName: string, text: string) => {
    // Verificar se é uma voz do ResponsiveVoice
    if (voiceName.includes('ResponsiveVoice')) {
      playResponsiveVoice(voiceName, text);
      return;
    }

    if (!('speechSynthesis' in window)) {
      setIsPlayingPreview(false);
      return;
    }
    
    // Aguardar vozes carregarem
    const loadVoices = () => {
      const voices = speechSynthesis.getVoices();
      const selectedVoiceObj = voices.find(voice => voice.name === voiceName);
      
      if (selectedVoiceObj) {
        const utterance = new SpeechSynthesisUtterance(text);
        utterance.voice = selectedVoiceObj;
        utterance.lang = 'pt-BR';
        
        // Configurações otimizadas para cada tipo de voz
        const voiceName_lower = voiceName.toLowerCase();
        if (voiceName_lower.includes('daniel') || voiceName_lower.includes('antonio') || 
            voiceName_lower.includes('donato') || voiceName_lower.includes('fabio') ||
            voiceName_lower.includes('humberto') || voiceName_lower.includes('nicolas') ||
            voiceName_lower.includes('ricardo') || voiceName_lower.includes('male')) {
          // Vozes masculinas
          utterance.pitch = 0.85;
          utterance.rate = 0.95;
        } else if (voiceName_lower.includes('francisca') || voiceName_lower.includes('brenda') ||
                   voiceName_lower.includes('elza') || voiceName_lower.includes('giovanna') ||
                   voiceName_lower.includes('leila') || voiceName_lower.includes('manuela') ||
                   voiceName_lower.includes('maria') || voiceName_lower.includes('female')) {
          // Vozes femininas
          utterance.pitch = 1.15;
          utterance.rate = 1.0;
        } else {
          utterance.pitch = 1.0;
          utterance.rate = 1.0;
        }
        
        utterance.volume = 1.0;
        
        utterance.onstart = () => {
          console.log(`🎵 Playing browser voice preview: ${voiceName}`);
        };
        
        utterance.onend = () => {
          setIsPlayingPreview(false);
          console.log(`🎵 Finished browser voice preview: ${voiceName}`);
        };
        
        utterance.onerror = (event) => {
          setIsPlayingPreview(false);
          console.log(`❌ Error playing browser voice preview: ${voiceName}`, event);
        };
        
        speechSynthesis.speak(utterance);
      } else {
        console.error('Voice not found:', voiceName);
        setIsPlayingPreview(false);
      }
    };
    
    // Carregar vozes se necessário
    if (speechSynthesis.getVoices().length === 0) {
      speechSynthesis.onvoiceschanged = loadVoices;
    } else {
      loadVoices();
    }
  };

  const playResponsiveVoice = (voiceName: string, text: string) => {
    // Usar ResponsiveVoice via CDN
    const script = document.createElement('script');
    script.src = 'https://code.responsivevoice.org/responsivevoice.js?key=FREE';
    script.onload = () => {
      const voiceId = voiceName.includes('Female') ? 'Brazilian Portuguese Female' : 'Brazilian Portuguese Male';
      
      if (window.responsiveVoice) {
        window.responsiveVoice.speak(text, voiceId, {
          pitch: voiceName.includes('Female') ? 1 : 0.8,
          rate: 1,
          volume: 1,
          onstart: () => {
            console.log(`🎵 Playing ResponsiveVoice preview: ${voiceName}`);
          },
          onend: () => {
            setIsPlayingPreview(false);
            console.log(`🎵 Finished ResponsiveVoice preview: ${voiceName}`);
          }
        });
      } else {
        setIsPlayingPreview(false);
        console.log(`❌ ResponsiveVoice not available`);
      }
    };
    
    script.onerror = () => {
      setIsPlayingPreview(false);
      console.log(`❌ Error loading ResponsiveVoice`);
    };
    
    if (!document.querySelector('script[src*="responsivevoice"]')) {
      document.head.appendChild(script);
    } else if (window.responsiveVoice) {
      const voiceId = voiceName.includes('Female') ? 'Brazilian Portuguese Female' : 'Brazilian Portuguese Male';
      window.responsiveVoice.speak(text, voiceId, {
        pitch: voiceName.includes('Female') ? 1 : 0.8,
        rate: 1,
        volume: 1,
        onstart: () => {
          console.log(`🎵 Playing ResponsiveVoice preview: ${voiceName}`);
        },
        onend: () => {
          setIsPlayingPreview(false);
          console.log(`🎵 Finished ResponsiveVoice preview: ${voiceName}`);
        }
      });
    }
  };


  // Connect to WebSocket
  useEffect(() => {
    const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
    const wsUrl = `${protocol}//${window.location.host}/ws`;
    console.log('Connecting to WebSocket:', wsUrl);
    const ws = new WebSocket(wsUrl);

    ws.onopen = () => {
      console.log('WebSocket connected successfully');
      setIsConnected(true);
      setSocket(ws);
    };

    ws.onclose = (event) => {
      console.log('WebSocket closed:', event.code, event.reason);
      setIsConnected(false);
      setSocket(null);
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    ws.onmessage = (event) => {
      console.log('Received WebSocket message:', event.data);
      try {
        const { type, payload } = JSON.parse(event.data);
        
        switch (type) {
          case 'user_message':
          case 'message_received':
            // Verificar se está no modo de voz
            const voiceCheckboxUser = document.querySelector('input[type="checkbox"]') as HTMLInputElement;
            const isVoiceModeActiveUser = voiceCheckboxUser?.checked || false;
            
            // No modo de voz, não mostrar mensagem do usuário
            if (!isVoiceModeActiveUser) {
              setMessages(prev => [...prev, {
                id: Date.now().toString(),
                content: payload.content,
                sender: 'user',
                timestamp: new Date(payload.timestamp)
              }]);
            }
            break;
            
          case 'ai_response_start':
            setIsStreaming(true);
            setStreamingMessage("");
            setIsAISpeaking(false); // Reset AI speaking state
            trackAIResponse(); // Start tracking AI response time
            
            // Detectar instabilidade se a resposta demorar muito
            setTimeout(() => {
              if (isStreaming) {
                setSystemStatus('unstable');
                setStatusMessage('Instabilidade encontrada, aguarde por favor');
                console.log('⚠️ Instabilidade detectada - resposta demorou mais que 2 segundos');
              }
            }, 2000);
            break;
            
          case 'ai_response_chunk':
            // Verificar se está no modo de voz
            const voiceCheckboxChunk = document.querySelector('input[type="checkbox"]') as HTMLInputElement;
            const isVoiceModeActiveChunk = voiceCheckboxChunk?.checked || false;
            
            // Capturar resposta para sincronização do vídeo
            setCurrentAIResponse(payload.fullText);
            
            // No modo de voz, não mostrar texto streaming
            if (!isVoiceModeActiveChunk) {
              setStreamingMessage(payload.fullText);
            }
            break;
            
          case 'ai_response_end':
            setIsStreaming(false);
            setIsProcessingMessage(false); // Allow new messages
            trackAIResponseComplete(); // Track AI response completion
            
            // Limpar status de instabilidade quando resposta chegou
            setSystemStatus('normal');
            setStatusMessage('');
            
            // Verificar se está no modo de voz
            const voiceCheckboxEnd = document.querySelector('input[type="checkbox"]') as HTMLInputElement;
            const isVoiceModeActiveEnd = voiceCheckboxEnd?.checked || false;
            
            console.log('🔍 Debug - Voice mode active:', isVoiceModeActiveEnd);
            
            if (isVoiceModeActiveEnd) {
              // MODO DE VOZ: Apenas áudio, SEM texto na tela
              console.log('🔊 VOICE ONLY MODE - Playing audio response');
              trackAudioSynthesis(); // Start tracking audio synthesis
              
              if ('speechSynthesis' in window && payload.content) {
                // Cancelar qualquer síntese anterior
                speechSynthesis.cancel();
                
                // Limpar texto para fala COMPLETAMENTE HUMANA
                const cleanContent = payload.content
                  .replace(/\*\*/g, '') // Remove **texto**
                  .replace(/\*/g, '')   // Remove *texto*
                  .replace(/#{1,6}\s*/g, '') // Remove # cabeçalhos
                  .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // Remove [texto](link)
                  .replace(/`([^`]+)`/g, '$1') // Remove `código`
                  .replace(/\d+\.\s+/g, '') // Remove numeração de listas
                  .replace(/[📊🎯🔊🎤📝✅❌🔄🎛️🗣️🔴🛑🔇⏰📦🎵]/g, '') // Remove emojis
                  .replace(/\([^)]*\)/g, '') // Remove parênteses e conteúdo
                  .replace(/\[[^\]]*\]/g, '') // Remove colchetes e conteúdo
                  .replace(/\s+/g, ' ') // Remove espaços extras
                  .trim();
                
                // DYNAMIC SPEECH RATE ADJUSTMENT
                const calculateDynamicRate = (text: string): number => {
                  const length = text.length;
                  const wordCount = text.split(' ').length;
                  
                  // Atualizar ritmo da conversa
                  const now = Date.now();
                  const timeSinceLastResponse = now - conversationRhythm.current.lastResponseTime;
                  conversationRhythm.current.responseCount++;
                  conversationRhythm.current.avgResponseTime = 
                    (conversationRhythm.current.avgResponseTime + timeSinceLastResponse) / 2;
                  conversationRhythm.current.lastResponseTime = now;
                  
                  // Detectar velocidade do usuário baseado no tempo de resposta
                  if (timeSinceLastResponse < 3000) {
                    conversationRhythm.current.userSpeechSpeed = 'fast';
                  } else if (timeSinceLastResponse > 8000) {
                    conversationRhythm.current.userSpeechSpeed = 'slow';
                  } else {
                    conversationRhythm.current.userSpeechSpeed = 'normal';
                  }
                  
                  // Detecta tipo de conteúdo
                  const isGreeting = /^(oi|olá|e aí|tudo bem|boa|bom dia)/i.test(text);
                  const isEmotional = /(chateado|triste|feliz|alegre|preocupado|ansioso|força|abraço)/i.test(text);
                  const isInformational = /(fazer|opções|pode|deve|precisa|documentar|procurar)/i.test(text);
                  const hasLists = text.includes('\n\n') || text.includes('1.') || text.includes('2.');
                  const isQuestion = text.includes('?');
                  
                  // Ajustes dinâmicos de velocidade - CONVERSA NATURAL NORMAL
                  let baseRate = 1.1; // Base normal como pessoa comum
                  
                  // Ajuste baseado no ritmo do usuário
                  const userSpeedMultiplier = {
                    'fast': 1.2,
                    'normal': 1.1,
                    'slow': 1.0
                  }[conversationRhythm.current.userSpeechSpeed];
                  
                  if (isGreeting && length < 50) {
                    baseRate = 1.2; // Cumprimentos animados
                  } else if (isEmotional) {
                    baseRate = 1.1; // Empático mas normal
                  } else if (isInformational || hasLists) {
                    baseRate = 1.1; // Informações claras e fluidas
                  } else if (isQuestion && length < 60) {
                    baseRate = 1.2; // Perguntas dinâmicas
                  } else if (length > 200) {
                    baseRate = 1.1; // Textos longos com ritmo normal - AUMENTADO
                  } else if (length < 30) {
                    baseRate = 1.3; // Respostas curtas mais vivas
                  }
                  
                  // Aplicar multiplicador do ritmo do usuário - range de pessoa normal
                  const finalRate = Math.max(0.9, Math.min(1.4, baseRate * userSpeedMultiplier));
                  
                  console.log(`🎛️ Dynamic Rate: ${finalRate.toFixed(2)} | Type: ${isGreeting ? 'greeting' : isEmotional ? 'emotional' : isInformational ? 'info' : isQuestion ? 'question' : 'general'} | Length: ${length} | User Speed: ${conversationRhythm.current.userSpeechSpeed}`);
                  return finalRate;
                };
                
                const dynamicRate = calculateDynamicRate(cleanContent);
                
                const utterance = new SpeechSynthesisUtterance(cleanContent);
                utterance.lang = 'pt-BR';
                utterance.rate = dynamicRate;
                utterance.pitch = 1.0;
                
                // FORÇA usar Microsoft Antonio sempre
                const systemVoices = speechSynthesis.getVoices();
                const antonioVoice = systemVoices.find(voice => 
                  voice.name.includes('Microsoft Antonio') && 
                  voice.name.includes('Natural') && 
                  voice.name.includes('Portuguese')
                );
                
                if (antonioVoice) {
                  utterance.voice = antonioVoice;
                  utterance.lang = antonioVoice.lang;
                  utterance.pitch = 0.9; // Ajuste para voz masculina
                  console.log(`✅ Usando Microsoft Antonio: ${antonioVoice.name}`);
                } else {
                  console.log(`❌ Microsoft Antonio não encontrado!`);
                }
                
                utterance.volume = 1.0;
                
                utterance.onstart = () => {
                  console.log('🔊 Speech started');
                  setIsAISpeaking(true);
                  
                  // BLOQUEIA ESCUTA: Para completamente a escuta quando IA está falando
                  if (isListening) {
                    console.log('🛑 BLOQUEIO: Parando escuta enquanto IA fala');
                    stopListening();
                  }
                };
                utterance.onend = () => {
                  console.log('🔊 Speech ended - reiniciando escuta');
                  setIsAISpeaking(false);
                  setIsProcessingMessage(false);
                  // Limpar resposta da IA para parar o vídeo
                  setCurrentAIResponse("");
                  
                  // RESTART IMEDIATO da escuta
                  setTimeout(() => {
                    console.log('🔄 RESTART AUTOMÁTICO DA ESCUTA');
                    
                    // VERIFICAR diretamente o checkbox do modo de voz
                    const voiceCheckboxRestart = document.querySelector('input[type="checkbox"]') as HTMLInputElement;
                    const isVoiceModeActiveRestart = voiceCheckboxRestart?.checked || false;
                    
                    console.log(`Debug: voiceMode=${isVoiceModeActiveRestart}, isListening=${isListening}`);
                    lastProcessedTranscript.current = "";
                    
                    // FORÇA o restart baseado no checkbox, não nas variáveis
                    if (isVoiceModeActiveRestart) {
                      console.log('🎤 Forçando restart da escuta (baseado no checkbox)...');
                      setConversationStarted(true); // Força estado
                      startPerformanceTracking();
                      startListening();
                    } else {
                      console.log('❌ Modo de voz não está ativo');
                    }
                  }, 800);
                };
                utterance.onerror = (e) => console.error('🔊 Speech error:', e);
                
                // Iniciar síntese de áudio
                setTimeout(() => {
                  speechSynthesis.speak(utterance);
                }, 200);
              }
            } else {
              // MODO TEXTO: Mostrar resposta na tela
              console.log('📝 TEXT MODE - Showing text response');
              setMessages(prev => [...prev, {
                id: Date.now().toString(),
                content: payload.content,
                sender: 'ai',
                timestamp: new Date(payload.timestamp)
              }]);
            }
            
            setStreamingMessage("");
            break;
            
          case 'ai_response':
            setMessages(prev => [...prev, {
              id: Date.now().toString(),
              content: payload.content,
              sender: 'ai',
              timestamp: new Date(payload.timestamp)
            }]);
            break;
            
          case 'ai_error':
            setIsStreaming(false);
            setStreamingMessage("");
            break;
        }
      } catch (error) {
        console.error('Error parsing WebSocket message:', error);
      }
    };

    return () => {
      console.log('Cleaning up WebSocket connection');
      ws.close();
    };
  }, []);

  // Auto-scroll to bottom
  useEffect(() => {
    if (outputRef.current) {
      outputRef.current.scrollTop = outputRef.current.scrollHeight;
    }
  }, [messages, streamingMessage]);

  // Manual voice listening control
  const handleStartVoiceListening = () => {
    if (!isListening && !isStreaming && !isAISpeaking) {
      setConversationStarted(true);
      startListening();
    }
  };

  // REMOVIDO: Sistema de "Intelligent Reset" que estava causando loop infinito

  // Handle speech transcript - SIMPLIFICADO
  useEffect(() => {
    if (transcript && !isListening && voiceMode && !isAISpeaking && !isProcessingMessage && transcript.trim().length > 3) {
      // Evita processar o mesmo transcript múltiplas vezes
      if (transcript === lastProcessedTranscript.current) {
        return;
      }

      lastProcessedTranscript.current = transcript;
      setLastMessageType('voice');
      handleSend(transcript);
    }
  }, [transcript, isListening, voiceMode, isAISpeaking, isProcessingMessage]);

  // Handle audio data when no transcript is available (fallback for network errors)
  useEffect(() => {
    if (audioData && !isListening && voiceMode && !transcript && !isAISpeaking && !isProcessingMessage) {
      console.log('🔄 Processando áudio sem transcript devido a erro de rede');
      setLastMessageType('voice');
      handleSendAudio(audioData);
    }
  }, [audioData, isListening, voiceMode, transcript, isAISpeaking, isProcessingMessage]);

  const handleSend = (message: string = input) => {
    if (!message.trim() || !socket || !isConnected || isProcessingMessage) {
      console.log('Cannot send:', { message: message.trim(), socket: !!socket, isConnected, isProcessing: isProcessingMessage });
      return;
    }
    
    console.log('Sending message:', message.trim());
    setIsProcessingMessage(true);
    setLastMessageType('text'); // Mark as text message
    socket.send(JSON.stringify({
      type: 'send_message',
      payload: { 
        content: message.trim(),
        customPrompt: customPrompt.trim() || undefined
      }
    }));
    
    setInput("");
  };

  const handleSendAudio = (audioBase64: string) => {
    if (!socket || !isConnected) {
      console.log('Cannot send audio: socket not connected');
      return;
    }
    
    console.log('Sending audio data');
    setLastMessageType('voice'); // Marcar como mensagem de voz
    socket.send(JSON.stringify({
      type: 'send_message',
      payload: { 
        content: '',
        audioData: audioBase64,
        customPrompt: customPrompt.trim() || undefined
      }
    }));
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      handleSend();
    }
  };

  const toggleVoice = () => {
    if (isListening) {
      stopListening();
    } else {
      startListening();
    }
  };

  return (
    <div className="h-screen bg-gray-900 text-white flex flex-col">
      {/* Header */}
      <div className="flex items-center justify-between p-4 border-b border-gray-700">
        <h1 className="text-lg font-medium">
          {isLoading ? 'Carregando...' : (activeCharacter?.characterName || 'Stream Realtime')}
        </h1>
        <div className="flex items-center space-x-4">
          {/* Voice Panel Toggle */}
          <button 
            onClick={() => setShowVoicePanel(!showVoicePanel)}
            className="flex items-center gap-2 px-3 py-1.5 bg-gray-800 hover:bg-gray-700 rounded-md text-sm transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
            </svg>
            Voice
          </button>
          
          {/* Performance Monitor Toggle */}
          <button 
            onClick={() => setShowPerformanceMonitor(!showPerformanceMonitor)}
            className="flex items-center gap-2 px-3 py-1.5 bg-gray-800 hover:bg-gray-700 rounded-md text-sm transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
            </svg>
            Performance
          </button>
          
          <div className="flex items-center space-x-2">
            <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}></div>
            <span className="text-sm text-gray-400">
              {isConnected ? 'Stream is live' : 'Disconnected'}
            </span>
          </div>
          <Button variant="ghost" size="sm" className="text-gray-400 hover:text-white">
            Get API key
          </Button>
        </div>
      </div>

      {/* Performance Monitor Panel */}
      {showPerformanceMonitor && (
        <div className="absolute right-4 top-16 w-80 bg-gray-800 border border-gray-600 rounded-lg shadow-xl z-50 p-4">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-white font-medium">Voice Performance Monitor</h3>
            <button 
              onClick={() => setShowPerformanceMonitor(false)}
              className="text-gray-400 hover:text-white"
            >
              ✕
            </button>
          </div>
          
          <div className="space-y-4">
            {/* Overall Quality Score */}
            <div className="bg-gray-700 rounded-lg p-3">
              <div className="flex items-center justify-between mb-2">
                <span className="text-gray-300 text-sm">Voice Quality Score</span>
                <span className={`text-lg font-bold ${
                  performanceMetrics.voiceQualityScore > 80 ? 'text-green-400' :
                  performanceMetrics.voiceQualityScore > 60 ? 'text-yellow-400' : 'text-red-400'
                }`}>
                  {performanceMetrics.voiceQualityScore}%
                </span>
              </div>
              <div className="w-full bg-gray-600 rounded-full h-2">
                <div 
                  className={`h-2 rounded-full transition-all duration-300 ${
                    performanceMetrics.voiceQualityScore > 80 ? 'bg-green-400' :
                    performanceMetrics.voiceQualityScore > 60 ? 'bg-yellow-400' : 'bg-red-400'
                  }`}
                  style={{ width: `${performanceMetrics.voiceQualityScore}%` }}
                ></div>
              </div>
            </div>

            {/* Performance Metrics */}
            <div className="grid grid-cols-2 gap-3">
              <div className="bg-gray-700 rounded-lg p-3">
                <div className="text-xs text-gray-400 mb-1">Speech Recognition</div>
                <div className="text-white font-medium">
                  {performanceMetrics.speechRecognitionLatency}ms
                </div>
              </div>
              
              <div className="bg-gray-700 rounded-lg p-3">
                <div className="text-xs text-gray-400 mb-1">AI Response</div>
                <div className="text-white font-medium">
                  {performanceMetrics.aiResponseTime}ms
                </div>
              </div>
              
              <div className="bg-gray-700 rounded-lg p-3">
                <div className="text-xs text-gray-400 mb-1">Audio Synthesis</div>
                <div className="text-white font-medium">
                  {performanceMetrics.audioSynthesisLatency}ms
                </div>
              </div>
              
              <div className="bg-gray-700 rounded-lg p-3">
                <div className="text-xs text-gray-400 mb-1">Total Interaction</div>
                <div className="text-white font-medium">
                  {performanceMetrics.totalInteractionTime}ms
                </div>
              </div>
            </div>

            {/* Conversation Stats */}
            <div className="bg-gray-700 rounded-lg p-3">
              <div className="text-xs text-gray-400 mb-2">Conversation Statistics</div>
              <div className="grid grid-cols-2 gap-2 text-sm">
                <div>
                  <span className="text-gray-300">Turns: </span>
                  <span className="text-white font-medium">{performanceMetrics.conversationTurns}</span>
                </div>
                <div>
                  <span className="text-gray-300">Avg Response: </span>
                  <span className="text-white font-medium">{performanceMetrics.averageResponseTime}ms</span>
                </div>
                <div>
                  <span className="text-gray-300">Error Rate: </span>
                  <span className="text-white font-medium">{performanceMetrics.errorRate}%</span>
                </div>
                <div>
                  <span className="text-gray-300">Last Interaction: </span>
                  <span className="text-white font-medium">
                    {performanceMetrics.lastInteractionAt ? 
                      new Date(performanceMetrics.lastInteractionAt).toLocaleTimeString() : 'N/A'}
                  </span>
                </div>
              </div>
            </div>

            {/* Performance Indicators */}
            <div className="bg-gray-700 rounded-lg p-3">
              <div className="text-xs text-gray-400 mb-2">Performance Indicators</div>
              <div className="flex justify-between text-xs">
                <div className="flex items-center gap-1">
                  <div className={`w-2 h-2 rounded-full ${
                    performanceMetrics.speechRecognitionLatency < 1000 ? 'bg-green-400' : 
                    performanceMetrics.speechRecognitionLatency < 2000 ? 'bg-yellow-400' : 'bg-red-400'
                  }`}></div>
                  <span className="text-gray-300">Speech</span>
                </div>
                <div className="flex items-center gap-1">
                  <div className={`w-2 h-2 rounded-full ${
                    performanceMetrics.aiResponseTime < 2000 ? 'bg-green-400' : 
                    performanceMetrics.aiResponseTime < 5000 ? 'bg-yellow-400' : 'bg-red-400'
                  }`}></div>
                  <span className="text-gray-300">AI</span>
                </div>
                <div className="flex items-center gap-1">
                  <div className={`w-2 h-2 rounded-full ${
                    performanceMetrics.audioSynthesisLatency < 500 ? 'bg-green-400' : 
                    performanceMetrics.audioSynthesisLatency < 1000 ? 'bg-yellow-400' : 'bg-red-400'
                  }`}></div>
                  <span className="text-gray-300">Audio</span>
                </div>
                <div className="flex items-center gap-1">
                  <div className={`w-2 h-2 rounded-full ${
                    performanceMetrics.totalInteractionTime < 4000 ? 'bg-green-400' : 
                    performanceMetrics.totalInteractionTime < 8000 ? 'bg-yellow-400' : 'bg-red-400'
                  }`}></div>
                  <span className="text-gray-300">Total</span>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Voice Panel */}
      {showVoicePanel && (
        <div className="bg-gray-800 border-b border-gray-700 p-4">
          <div className="max-w-2xl">
            <h3 className="text-sm font-medium mb-3 text-white">Voice</h3>
            <div className="space-y-4">
              
              {/* Custom Prompt Section */}
              <div>
                <label className="block text-sm font-medium text-gray-300 mb-2">
                  Instruções Personalizadas para a IA
                </label>
                <textarea 
                  value={customPrompt}
                  onChange={(e) => setCustomPrompt(e.target.value)}
                  placeholder="Ex: Seja mais casual e use gírias brasileiras. Responda como um amigo próximo. Fale de forma divertida e descontraída..."
                  className="w-full bg-gray-700 border border-gray-600 rounded-md px-3 py-2 text-white focus:outline-none focus:ring-2 focus:ring-blue-500 resize-none h-20 text-sm"
                />
                <p className="text-xs text-gray-400 mt-1">
                  Configure como a IA deve se comportar na conversa (opcional)
                </p>
              </div>

              <div>
                <label className="block text-sm font-medium text-gray-300 mb-3">
                  Seleção de Voz {isLoadingVoices ? "(Carregando...)" : `(${availableVoices.length} opções disponíveis)`}
                </label>
                
                {/* Voz atualmente selecionada */}
                <div className="mb-3 p-3 bg-blue-900/30 border border-blue-600 rounded-lg">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-white font-medium">{selectedVoice}</p>
                      <p className="text-xs text-blue-300">
                        {availableVoices.find(v => v.name === selectedVoice)?.ssmlGender} - {availableVoices.find(v => v.name === selectedVoice)?.naturalSampleRateHertz}Hz
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => playVoicePreview(selectedVoice)}
                      className="text-blue-400 hover:text-blue-300 hover:bg-blue-800/50"
                      disabled={isPlayingPreview}
                    >
                      <svg className="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072m2.828-9.9a9 9 0 010 14.142M6.343 6.343a1 1 0 011.414 0L12 10.586l4.243-4.243a1 1 0 111.414 1.414L13.414 12l4.243 4.243a1 1 0 01-1.414 1.414L12 13.414l-4.243 4.243a1 1 0 01-1.414-1.414L10.586 12 6.343 7.757a1 1 0 010-1.414z" />
                      </svg>
                      {isPlayingPreview ? 'Tocando...' : 'Testar'}
                    </Button>
                  </div>
                </div>

                {/* Lista organizada de vozes */}
                <div className="max-h-80 overflow-y-auto border border-gray-600 rounded-lg bg-gray-800">
                  {/* Vozes Masculinas */}
                  <div className="border-b border-gray-700">
                    <div className="bg-gray-750 px-3 py-2 border-b border-gray-700">
                      <h4 className="text-sm font-semibold text-blue-300 flex items-center">
                        <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z"/>
                        </svg>
                        Vozes Masculinas ({availableVoices.filter(v => v.ssmlGender === 'MALE').length})
                      </h4>
                    </div>
                    {availableVoices.filter(voice => voice.ssmlGender === 'MALE').map((voice, index, filteredArray) => (
                      <div 
                        key={voice.name} 
                        className={`flex items-center justify-between p-2 hover:bg-gray-700 transition-colors ${
                          index !== filteredArray.length - 1 ? 'border-b border-gray-700' : ''
                        } ${selectedVoice === voice.name ? 'bg-blue-900/30' : ''}`}
                      >
                        <div className="flex items-center space-x-2 flex-1">
                          <input
                            type="radio"
                            id={voice.name}
                            name="voice"
                            value={voice.name}
                            checked={selectedVoice === voice.name}
                            onChange={(e) => {
                              console.log(`🔄 Mudando voz para: ${e.target.value}`);
                              setSelectedVoice(e.target.value);
                            }}
                            className="text-blue-500 bg-gray-700 border-gray-600 focus:ring-blue-500"
                          />
                          <div className="flex-1">
                            <label htmlFor={voice.name} className="text-white text-sm font-medium cursor-pointer">
                              {voice.name}
                            </label>
                            <p className="text-xs text-gray-400">
                              {voice.provider} • {voice.naturalSampleRateHertz}Hz
                            </p>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => playVoicePreview(voice.name)}
                          className="text-gray-400 hover:text-blue-300 hover:bg-gray-600 ml-2 py-1 px-2"
                          disabled={isPlayingPreview}
                        >
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072" />
                          </svg>
                        </Button>
                      </div>
                    ))}
                  </div>

                  {/* Vozes Femininas */}
                  <div>
                    <div className="bg-gray-750 px-3 py-2 border-b border-gray-700">
                      <h4 className="text-sm font-semibold text-pink-300 flex items-center">
                        <svg className="w-4 h-4 mr-2" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M10 9a3 3 0 100-6 3 3 0 000 6zm-7 9a7 7 0 1114 0H3z"/>
                        </svg>
                        Vozes Femininas ({availableVoices.filter(v => v.ssmlGender === 'FEMALE').length})
                      </h4>
                    </div>
                    {availableVoices.filter(voice => voice.ssmlGender === 'FEMALE').map((voice, index, filteredArray) => (
                      <div 
                        key={voice.name} 
                        className={`flex items-center justify-between p-2 hover:bg-gray-700 transition-colors ${
                          index !== filteredArray.length - 1 ? 'border-b border-gray-700' : ''
                        } ${selectedVoice === voice.name ? 'bg-blue-900/30' : ''}`}
                      >
                        <div className="flex items-center space-x-2 flex-1">
                          <input
                            type="radio"
                            id={voice.name}
                            name="voice"
                            value={voice.name}
                            checked={selectedVoice === voice.name}
                            onChange={(e) => {
                              console.log(`🔄 Mudando voz para: ${e.target.value}`);
                              setSelectedVoice(e.target.value);
                            }}
                            className="text-blue-500 bg-gray-700 border-gray-600 focus:ring-blue-500"
                          />
                          <div className="flex-1">
                            <label htmlFor={voice.name} className="text-white text-sm font-medium cursor-pointer">
                              {voice.name}
                            </label>
                            <p className="text-xs text-gray-400">
                              {voice.provider} • {voice.naturalSampleRateHertz}Hz
                            </p>
                          </div>
                        </div>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => playVoicePreview(voice.name)}
                          className="text-gray-400 hover:text-pink-300 hover:bg-gray-600 ml-2 py-1 px-2"
                          disabled={isPlayingPreview}
                        >
                          <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.536 8.464a5 5 0 010 7.072" />
                          </svg>
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
                
                <p className="text-xs text-gray-500 mt-2">
                  Clique no botão de teste para ouvir uma prévia de cada voz
                </p>
              </div>
              
              <div className="space-y-3">
                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-2 text-sm text-gray-300">
                    <input 
                      type="checkbox" 
                      checked={voiceMode}
                      onChange={(e) => {
                        setVoiceMode(e.target.checked);
                        if (!e.target.checked) {
                          stopListening();
                        }
                      }}
                      className="rounded border-gray-600 bg-gray-700 text-blue-500 focus:ring-blue-500"
                    />
                    Modo de voz (resposta por áudio)
                  </label>
                </div>
                
                {voiceMode && (
                  <div className="flex gap-2">
                    {!conversationStarted && !isListening && !isStreaming && !isAISpeaking && (
                      <button
                        onClick={handleStartVoiceListening}
                        className="px-4 py-2 rounded-md text-sm font-medium transition-all bg-blue-600 hover:bg-blue-700 text-white"
                      >
                        🎤 Iniciar Conversa
                      </button>
                    )}
                    
                    {conversationStarted && (
                      <div className="px-4 py-2 rounded-md text-sm font-medium text-white flex items-center gap-2 bg-green-600">
                        <div className="w-2 h-2 bg-white rounded-full animate-pulse"></div>
                        {isListening ? '🎤 Ouvindo... Fale naturalmente' : 
                         isAISpeaking ? '🔊 IA respondendo...' :
                         isStreaming ? '⏳ Processando...' : 
                         '✅ Conversa automática ativa - Continue falando'}
                      </div>
                    )}
                  </div>
                )}
              </div>
              
              <div className="flex flex-col gap-1">
                <div className="flex items-center gap-2 text-xs text-gray-400">
                  <div className={`w-2 h-2 rounded-full ${isListening ? 'bg-red-500 animate-pulse' : 'bg-gray-500'}`}></div>
                  {isListening ? "Escutando..." : "Pausado"}
                </div>
                {isUnstable && (
                  <div className="flex items-center gap-2 text-xs text-yellow-400 animate-pulse">
                    <div className="w-2 h-2 rounded-full bg-yellow-400"></div>
                    Instabilidade encontrada, aguarde por favor
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex flex-col items-center justify-center p-8">
        
        {/* Avatar de Vídeo Falante */}
        <div className="flex justify-center mb-6">
          <VideoAvatar 
            isAISpeaking={isAISpeaking}
            voiceMode={voiceMode}
            currentResponse={currentAIResponse}
            videoUrl={activeCharacter?.videoUrl}
          />
        </div>

        {/* Mensagem de Instabilidade */}
        {(isProcessingMessage || (!isConnected && voiceMode)) && (
          <div className="mb-4 p-3 bg-yellow-500/20 border border-yellow-500/40 rounded-lg flex items-center gap-2 max-w-md">
            <div className="w-2 h-2 rounded-full bg-yellow-400 animate-pulse"></div>
            <span className="text-yellow-300 text-sm font-medium">
              Instabilidade encontrada, aguarde por favor
            </span>
          </div>
        )}



        {/* Output Area */}
        <div 
          ref={outputRef}
          className="w-full max-w-4xl h-96 mb-8 overflow-y-auto bg-transparent text-white font-mono text-sm leading-relaxed"
        >
          {messages.map((message) => (
            <div key={message.id} className="mb-4">
              <div className="text-gray-400 text-xs mb-1">
                {message.sender === 'user' ? 'Você' : 'IA'} • {message.timestamp.toLocaleTimeString()}
              </div>
              <div className="whitespace-pre-wrap">{message.content}</div>
            </div>
          ))}
          
          {/* Streaming Message */}
          {isStreaming && streamingMessage && (
            <div className="mb-4">
              <div className="text-gray-400 text-xs mb-1">
                IA • Streaming...
              </div>
              <div className="whitespace-pre-wrap">
                {streamingMessage}
                <span className="inline-block w-2 h-4 bg-blue-500 ml-1 animate-pulse"></span>
              </div>
            </div>
          )}
        </div>

        {/* Input Area */}
        <div className="w-full max-w-4xl relative">
          <div className="flex items-center space-x-4 bg-gray-800 rounded-lg p-4">
            
            {/* Voice Button */}
            {speechSupported && (
              <Button
                onClick={toggleVoice}
                variant="ghost"
                size="icon"
                className={`flex-shrink-0 w-10 h-10 rounded-full transition-colors ${
                  isListening 
                    ? 'bg-red-500 hover:bg-red-600 text-white' 
                    : 'bg-blue-600 hover:bg-blue-700 text-white'
                }`}
              >
                {isListening ? <Square className="h-4 w-4" /> : <Mic className="h-4 w-4" />}
              </Button>
            )}

            {/* Text Input */}
            <input
              ref={inputRef}
              type="text"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder="Start typing a prompt"
              disabled={!isConnected || isListening}
              className="flex-1 bg-transparent text-white placeholder-gray-400 border-none outline-none text-lg"
            />

            {/* Run Button */}
            <Button
              onClick={() => handleSend()}
              disabled={!input.trim() || !isConnected}
              variant="ghost"
              size="sm"
              className="text-gray-400 hover:text-white flex items-center space-x-2"
            >
              <span>Run</span>
              <span className="text-xs bg-gray-600 px-1 rounded">⌘↵</span>
            </Button>
          </div>

          {/* Voice Status */}
          {isListening && (
            <div className="absolute -top-12 left-0 right-0 text-center">
              <div className="inline-flex items-center space-x-2 bg-red-500/20 text-red-400 px-3 py-1 rounded-lg text-sm">
                <div className="w-2 h-2 bg-red-500 rounded-full animate-pulse"></div>
                <span>Ouvindo... fale agora</span>
              </div>
            </div>
          )}
        </div>

        {/* Help Text */}
        <p className="text-gray-500 text-sm mt-4 text-center">
          {speechSupported 
            ? "Digite sua pergunta ou clique no microfone para falar diretamente" 
            : "Digite sua pergunta e pressione Enter"
          }
        </p>
      </div>
    </div>
  );
}