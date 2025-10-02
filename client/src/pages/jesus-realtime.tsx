import { useState, useRef, useCallback, useEffect } from 'react';
import { Mic, MicOff, Phone, PhoneOff, Loader2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useQuery } from '@tanstack/react-query';
import { useWebSpeechAI } from '@/hooks/use-web-speech-ai';
import VideoAvatar from '@/components/video-avatar';
import DirectCamera from '@/components/direct-camera';
import { Settings } from '@shared/schema-sqlite';
import { useI18n } from '@/lib/i18n';
import { useDebugLogs } from '@/hooks/use-debug-logs';
import DebugPanel from '@/components/debug-panel';

export default function JesusRealtimePage() {
  const [showTranscripts, setShowTranscripts] = useState(false);
  const [initProgress, setInitProgress] = useState(0);
  const [initMessage, setInitMessage] = useState('');
  const { t } = useI18n();
  
  // Sistema de debug integrado
  const { logs, addLog, clearLogs, isVisible, toggleVisibility } = useDebugLogs();

  // Log inicial da página
  useEffect(() => {
    addLog('🚀 Página de conversa com Jesus carregada (IA Local)', 'info', 'system');
    addLog('🤖 Sistema 100% local ativo - sem OpenAI, custo zero!', 'success', 'system');
    addLog('📊 Sistema de debug ativado - monitore os logs em tempo real', 'success', 'system');
  }, [addLog]);
  
  // Fetch dynamic settings for the character (public endpoint)
  const { data: settings, isLoading } = useQuery<Settings>({
    queryKey: ['/api/settings/public'],
    // Usando configurações padrão do queryClient para evitar conflitos
  });

  // Get the active character based on currentCharacterId or isActive flag
  const activeCharacter = settings 
    ? (settings.characters?.find(c => c.id === settings.currentCharacterId) || 
       settings.characters?.find(c => c.isActive) || 
       settings.characters?.[0])
    : undefined;

  const {
    isConnected,
    isListening,
    isSpeaking,
    userTranscript,
    jesusTranscript,
    error,
    isInitializing,
    initialize,
    disconnect,
    startListening, // Função para ativar microfone
    startGreeting, // Função para saudação manual
    sessionId,
    simulateUserInput // Função de teste para versão sem áudio
  } = useWebSpeechAI({
    autoStart: false, // Não iniciar automaticamente
    jesusPersona: activeCharacter?.persona || 'Jesus Cristo compassivo e amoroso'
  });



  const handleStartConversation = useCallback(async () => {
    // Evitar múltiplas inicializações simultâneas
    if (isInitializing || isConnected) {
      console.log('⚠️ Sistema já está inicializando ou conectado');
      if (isInitializing) {
        addLog('⚠️ Inicialização já em andamento, aguarde...', 'warning', 'system');
      } else {
        addLog('✅ Sistema já está conectado e pronto!', 'success', 'system');
      }
      return;
    }

    try {
      console.log('🚀 Iniciando conversa com Jesus (IA Local)...');
      addLog('🚀 Iniciando conversa com Jesus (IA Local)...', 'info', 'system');
      
      // Resetar progresso
      setInitProgress(0);
      setInitMessage('Iniciando sistema...');
      
      // Simular progresso visual
      const progressSteps = [
        { progress: 20, message: 'Verificando suporte do navegador...' },
        { progress: 40, message: 'Configurando reconhecimento de voz...' },
        { progress: 60, message: 'Carregando modelo de IA...' },
        { progress: 80, message: 'Inicializando sistema...' },
        { progress: 100, message: 'Conectando...' }
      ];
      
      // Atualizar progresso em paralelo com a inicialização
      const progressInterval = setInterval(() => {
        setInitProgress(prev => {
          const nextStep = progressSteps.find(step => step.progress > prev);
          if (nextStep) {
            setInitMessage(nextStep.message);
            return nextStep.progress;
          }
          return prev;
        });
      }, 800);
      
      await initialize();
      
      // Limpar intervalo e finalizar progresso
      clearInterval(progressInterval);
      setInitProgress(100);
      setInitMessage('Sistema conectado!');
      
      // Aguardar um pouco para mostrar o progresso completo
      await new Promise(resolve => setTimeout(resolve, 500));
      
      // Resetar indicadores
      setInitProgress(0);
      setInitMessage('');
      
      addLog('✅ Sistema de IA local inicializado com sucesso!', 'success', 'system');
      
      // 🎯 CORREÇÃO CRÍTICA: Ativar microfone DIRETAMENTE como no backup que funcionava
      console.log('🎤 [JesusRealtime] Ativando microfone DIRETAMENTE (sem saudação primeiro)...');
      addLog('🎤 Ativando microfone para conversa...', 'info', 'system');
      
      // Aguardar um pouco para garantir que o sistema está pronto
      setTimeout(async () => {
        try {
          // ATIVAR MICROFONE DIRETAMENTE (como no backup que funcionava)
          await startListening();
          addLog('✅ Microfone ativado com sucesso! Pode falar agora.', 'success', 'system');
          console.log('✅ [JesusRealtime] Microfone ativado - usuário pode falar');
          
        } catch (error) {
          console.error('❌ Erro ao ativar microfone:', error);
          addLog('❌ Erro ao ativar microfone', 'error', 'system');
          
          // Tentar novamente após um delay
          setTimeout(async () => {
            try {
              console.log('🔄 [JesusRealtime] Tentativa de reativação do microfone...');
              await startListening();
              addLog('✅ Microfone ativado na segunda tentativa!', 'success', 'system');
            } catch (retryError) {
              console.error('❌ Falha na reativação do microfone:', retryError);
              addLog('❌ Falha ao reativar microfone - tente novamente', 'error', 'system');
            }
          }, 2000);
        }
      }, 500); // Delay menor para ativação mais rápida
    } catch (error) {
      console.error('❌ Erro ao inicializar IA local:', error);
      const errorMessage = error instanceof Error ? error.message : String(error);
      
      // Resetar indicadores em caso de erro
      setInitProgress(0);
      setInitMessage('');
      
      addLog(`❌ Erro detectado: ${errorMessage}`, 'error', 'system');
    }
  }, [initialize, addLog, isInitializing, isConnected, startListening]);

  const handleEndConversation = useCallback(() => {
    console.log('🔌 Encerrando conversa com Jesus (IA Local)...');
    addLog('🔌 Encerrando conversa com Jesus (IA Local)...', 'info', 'system');
    disconnect();
    addLog('✅ Sistema de IA local desconectado', 'success', 'system');
  }, [disconnect, addLog]);

  const toggleTranscripts = useCallback(() => {
    setShowTranscripts(prev => !prev);
  }, []);

  // Função de teste para versão sem áudio
  const handleTestInput = useCallback(() => {
    if (simulateUserInput && isConnected) {
      const testMessages = [
        "Olá Jesus, como você está hoje?",
        "Qual é a sua mensagem de esperança para mim?",
        "Como posso encontrar paz em tempos difíceis?",
        "Obrigado por estar sempre comigo"
      ];
      const randomMessage = testMessages[Math.floor(Math.random() * testMessages.length)];
      addLog(`🧪 Testando entrada sem áudio: "${randomMessage}"`, 'info', 'test');
      simulateUserInput(randomMessage);
    }
  }, [simulateUserInput, isConnected, addLog]);

  // Monitoramento de estados para debug
  useEffect(() => {
    if (isConnected) {
      addLog('🔗 IA Local conectada e pronta para uso', 'success', 'system');
      addLog(`📋 Sessão ID: ${sessionId}`, 'info', 'system');
    } else {
      addLog('🔌 IA Local desconectada', 'info', 'system');
    }
  }, [isConnected, sessionId, addLog]);

  useEffect(() => {
    if (isListening) {
      addLog('🎤 Usuário está falando...', 'info', 'speech');
    } else if (isConnected) {
      addLog('🤫 Usuário parou de falar', 'info', 'speech');
    }
  }, [isListening, isConnected, addLog]);

  // Ref para rastrear se Jesus estava falando anteriormente
  const wasSpeakingRef = useRef(false);

  useEffect(() => {
    if (isSpeaking) {
      addLog('🗣️ Jesus está respondendo...', 'info', 'speech');
      wasSpeakingRef.current = true;
    } else if (isConnected && wasSpeakingRef.current) {
      // Só adiciona o log se Jesus realmente estava falando antes
      addLog('✅ Jesus terminou de falar', 'success', 'speech');
      wasSpeakingRef.current = false;
    }
  }, [isSpeaking, isConnected, addLog]);

  useEffect(() => {
    if (userTranscript) {
      addLog(`📝 Transcrição do usuário: "${userTranscript}"`, 'info', 'speech');
    }
  }, [userTranscript, addLog]);

  useEffect(() => {
    if (jesusTranscript) {
      addLog(`💬 Resposta de Jesus: "${jesusTranscript}"`, 'success', 'speech');
    }
  }, [jesusTranscript, addLog]);

  useEffect(() => {
    if (error) {
      addLog(`❌ Erro detectado: ${error}`, 'error', 'system');
    }
  }, [error, addLog]);

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-purple-900 to-indigo-900 flex flex-col items-center justify-center p-4">
      {/* Header */}
      <div className="text-center mb-8">
        <h1 className="text-4xl font-bold text-white mb-2" data-testid="title-character-ai">
          🙏 {error ? t('ai_system') : (isLoading ? t('loading') : (activeCharacter?.characterName || t('ai_system')))}
        </h1>
        <p className="text-blue-200 text-lg" data-testid="subtitle-realtime">
          {error ? t('system_config_problems') : (isLoading ? t('loading') : (activeCharacter?.shortDescription || t('spiritual_companion_ai')))}
        </p>
      </div>

      {/* Video Avatar - Jesus em oval */}
      {isConnected && (
        <div className="mb-8">
          <VideoAvatar 
            isAISpeaking={isSpeaking}
            voiceMode={isConnected}
            currentResponse={jesusTranscript}
            videoUrl={activeCharacter?.videoUrl}
            characterName={activeCharacter?.characterName}
          />
        </div>
      )}

      {/* Câmera do Usuário */}
      {isConnected && (
        <div className="mb-8">
          <div className="text-center mb-4">
            <h3 className="text-xl font-semibold text-white" data-testid="title-user-camera">
              📷 {t('your_camera')}
            </h3>
            <p className="text-blue-200 text-sm" data-testid="subtitle-user-camera">
              {t('activate_camera_realistic')}
            </p>
          </div>
          <DirectCamera />
        </div>
      )}

      {/* Main Interface */}
      <Card className="w-full max-w-lg bg-white/10 backdrop-blur border-white/20">
        <CardContent className="p-8">
          
          {/* Connection Status */}
          <div className="flex flex-col items-center mb-6 space-y-2">
            <Badge 
              variant={isConnected ? "default" : "secondary"} 
              className={`text-sm ${isConnected ? 'bg-green-500' : 'bg-gray-500'}`}
              data-testid={`status-${isConnected ? 'connected' : 'disconnected'}`}
            >
              {isConnected ? t('status_connected') : t('status_disconnected')}
            </Badge>
            
            {/* Indicador de IA Local */}
            <Badge 
              variant="outline" 
              className="text-xs bg-blue-500/20 border-blue-400 text-blue-200"
              data-testid="ai-local-indicator"
            >
              🤖 IA Local • Custo Zero • 100% Privado
            </Badge>
          </div>

          {/* Speaking Status */}
          {isConnected && (
            <div className="text-center mb-6">
              {isListening && (
                <div className="text-blue-300 font-medium" data-testid="status-user-speaking">
                  🎤 {t('you_are_speaking')}
                </div>
              )}
              {isSpeaking && (
                <div className="text-green-300 font-medium" data-testid="status-character-speaking">
                  🗣️ {t('character_responding', { name: activeCharacter?.characterName || t('assistant') })}
                </div>
              )}
              {!isListening && !isSpeaking && isConnected && (
                <div className="text-gray-300" data-testid="status-waiting">
                  👂 {t('character_listening', { name: activeCharacter?.characterName || t('assistant') })}
                </div>
              )}
            </div>
          )}

          {/* Progress Indicator */}
          {(isInitializing || initProgress > 0) && (
            <div className="mb-6 space-y-3">
              <div className="text-center">
                <div className="flex items-center justify-center space-x-2 mb-2">
                  <Loader2 className="w-5 h-5 animate-spin text-blue-400" />
                  <span className="text-blue-200 font-medium">
                    {initMessage || 'Inicializando sistema...'}
                  </span>
                </div>
                
                {/* Progress Bar */}
                <div className="w-full bg-gray-700 rounded-full h-2">
                  <div 
                    className="bg-blue-500 h-2 rounded-full transition-all duration-300 ease-out"
                    style={{ width: `${initProgress}%` }}
                  />
                </div>
                
                {/* Progress Percentage */}
                <div className="text-xs text-gray-400 mt-1">
                  {initProgress}% concluído
                </div>
              </div>
            </div>
          )}

          {/* Main Action Button */}
          <div className="flex justify-center mb-6">
            {!isConnected ? (
              <Button
                onClick={handleStartConversation}
                disabled={!!error || isInitializing || initProgress > 0}
                size="lg"
                className="bg-blue-600 hover:bg-blue-700 text-white font-semibold py-4 px-8 rounded-full disabled:bg-gray-600 disabled:cursor-not-allowed"
                data-testid="button-start-conversation"
              >
                {isInitializing || initProgress > 0 ? (
                  <>
                    <Loader2 className="w-5 h-5 mr-2 animate-spin" />
                    Conectando...
                  </>
                ) : (
                  <>
                    <Phone className="w-5 h-5 mr-2" />
                    {error ? 'Sistema Indisponível' : 'INICIAR CONVERSA'}
                  </>
                )}
              </Button>
            ) : (
              <Button
                onClick={handleEndConversation}
                size="lg"
                variant="destructive"
                className="bg-red-600 hover:bg-red-700 text-white font-semibold py-4 px-8 rounded-full"
                data-testid="button-end-conversation"
              >
                <PhoneOff className="w-5 h-5 mr-2" />
                {t('end_conversation')}
              </Button>
            )}
          </div>

          {/* Test Button for No-Audio Version */}
          {isConnected && simulateUserInput && (
            <div className="flex justify-center mb-4">
              <Button
                onClick={handleTestInput}
                size="sm"
                className="bg-purple-600 hover:bg-purple-700 text-white font-medium px-4 py-2 rounded-lg"
                data-testid="button-test-input"
              >
                🧪 Testar Entrada (Sem Áudio)
              </Button>
            </div>
          )}



          {/* Android Diagnostic Link */}
          {/Android/i.test(navigator.userAgent) && (
            <div className="flex justify-center mb-6">
              <a
                href="/android-diagnostic.html"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center px-4 py-2 bg-orange-600 hover:bg-orange-700 text-white text-sm font-medium rounded-lg transition-colors"
              >
                🔧 Diagnóstico Android
              </a>
            </div>
          )}


          {/* Error Display */}
          {error && (
            <div 
              className="bg-red-500/20 border border-red-500/50 text-red-200 p-4 rounded-lg mb-4"
              data-testid="error-message"
            >
              <strong>{t('error')}:</strong> {error}
            </div>
          )}

          {/* Transcripts */}
          {showTranscripts && isConnected && (
            <div className="space-y-4">
              {userTranscript && (
                <div 
                  className="bg-blue-500/20 p-4 rounded-lg border border-blue-500/50"
                  data-testid="transcript-user"
                >
                  <div className="text-blue-200 text-sm font-medium mb-1">{t('you_said')}:</div>
                  <div className="text-white">{userTranscript}</div>
                </div>
              )}
              
              {jesusTranscript && (
                <div 
                  className="bg-green-500/20 p-4 rounded-lg border border-green-500/50"
                  data-testid="transcript-character"
                >
                  <div className="text-green-200 text-sm font-medium mb-1">{t('character_responded', { name: activeCharacter?.characterName || t('assistant') })}:</div>
                  <div className="text-white">{jesusTranscript}</div>
                </div>
              )}
            </div>
          )}


        </CardContent>
      </Card>

      {/* Instructions - only show when NOT connected */}
      {!isConnected && (
        <div className="mt-8 text-center text-blue-200 max-w-md">
          <h3 className="font-semibold mb-2" data-testid="instructions-title">
            {t('how_to_use')} (IA Local):
          </h3>
          <ol className="text-sm space-y-1 list-decimal list-inside">
            <li>{t('instruction_click_start', { name: activeCharacter?.characterName || t('character') })}</li>
            <li>{t('instruction_allow_microphone')}</li>
            <li>{t('instruction_speak_naturally')}</li>
            <li>{t('instruction_continuous_flow')}</li>
          </ol>
          <div className="mt-4 text-xs text-green-300">
            ✅ Sistema 100% local • Sem custos • Privacidade total
          </div>
        </div>
      )}

      {/* Technical Info */}
      <div className="mt-6 text-center text-gray-400 text-xs">
        <p data-testid="tech-info">
          {settings?.footerText || t('loading')}
        </p>
      </div>

      {/* Debug Panel - Sistema de debug em tempo real */}
      <DebugPanel
        logs={logs}
        isVisible={isVisible}
        onToggle={toggleVisibility}
        onClear={clearLogs}
        maxLogs={100}
      />
    </div>
  );
}