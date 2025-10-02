/**
 * Componente de Diagnóstico Avançado do Sistema
 * Verifica todos os aspectos do sistema de áudio e debug
 */

import React, { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Progress } from '@/components/ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useDebugLogs } from '@/hooks/use-debug-logs';
import { useWebSpeechAI } from '@/hooks/use-web-speech-ai.tsx';
import DebugPanel from '@/components/debug-panel';
import { 
  CheckCircle, 
  XCircle, 
  AlertTriangle, 
  Info, 
  Mic, 
  Volume2, 
  Wifi, 
  Settings,
  RefreshCw,
  Play,
  Square
} from 'lucide-react';

interface DiagnosticResult {
  name: string;
  status: 'success' | 'warning' | 'error' | 'info';
  message: string;
  details?: string;
}

export default function SystemDiagnostics() {
  const { logs, addLog, clearLogs, isVisible, toggleVisibility } = useDebugLogs();
  const [diagnostics, setDiagnostics] = useState<DiagnosticResult[]>([]);
  const [isRunning, setIsRunning] = useState(false);
  const [progress, setProgress] = useState(0);

  // Hook do sistema de áudio com debug
  const {
    isConnected,
    isListening,
    isSpeaking,
    error,
    userTranscript,
    jesusTranscript,
    initialize,
    disconnect,
    startListening,
    stopListening,
    isSupported
  } = useWebSpeechAI({
    onDebugLog: addLog,
    autoStart: false
  });

  const getStatusIcon = (status: DiagnosticResult['status']) => {
    switch (status) {
      case 'success': return <CheckCircle className="w-4 h-4 text-green-500" />;
      case 'warning': return <AlertTriangle className="w-4 h-4 text-yellow-500" />;
      case 'error': return <XCircle className="w-4 h-4 text-red-500" />;
      default: return <Info className="w-4 h-4 text-blue-500" />;
    }
  };

  const getStatusColor = (status: DiagnosticResult['status']) => {
    switch (status) {
      case 'success': return 'bg-green-100 text-green-800 border-green-200';
      case 'warning': return 'bg-yellow-100 text-yellow-800 border-yellow-200';
      case 'error': return 'bg-red-100 text-red-800 border-red-200';
      default: return 'bg-blue-100 text-blue-800 border-blue-200';
    }
  };

  const runDiagnostics = async () => {
    setIsRunning(true);
    setProgress(0);
    setDiagnostics([]);
    
    addLog('🔍 Iniciando diagnóstico completo do sistema', 'info', 'system');
    
    const results: DiagnosticResult[] = [];
    const totalTests = 12;
    let currentTest = 0;

    const updateProgress = () => {
      currentTest++;
      setProgress((currentTest / totalTests) * 100);
    };

    // Teste 1: Verificar navegador
    addLog('🌐 Verificando compatibilidade do navegador...', 'info', 'system');
    const userAgent = navigator.userAgent;
    const isChrome = /Chrome/i.test(userAgent);
    const isFirefox = /Firefox/i.test(userAgent);
    const isEdge = /Edge/i.test(userAgent);
    const isSafari = /Safari/i.test(userAgent) && !/Chrome/i.test(userAgent);
    
    results.push({
      name: 'Navegador',
      status: (isChrome || isFirefox || isEdge) ? 'success' : isSafari ? 'warning' : 'error',
      message: `${isChrome ? 'Chrome' : isFirefox ? 'Firefox' : isEdge ? 'Edge' : isSafari ? 'Safari' : 'Desconhecido'}`,
      details: userAgent.substring(0, 100)
    });
    updateProgress();

    // Teste 2: Verificar HTTPS
    addLog('🔒 Verificando protocolo HTTPS...', 'info', 'system');
    const isHTTPS = window.location.protocol === 'https:';
    results.push({
      name: 'Protocolo HTTPS',
      status: isHTTPS ? 'success' : 'warning',
      message: isHTTPS ? 'HTTPS ativo' : 'HTTP - pode causar problemas no Android',
      details: window.location.href
    });
    updateProgress();

    // Teste 3: Verificar dispositivo
    addLog('📱 Verificando tipo de dispositivo...', 'info', 'system');
    const isAndroid = /Android/i.test(userAgent);
    const isIOS = /iPhone|iPad|iPod/i.test(userAgent);
    const isMobile = isAndroid || isIOS;
    
    results.push({
      name: 'Dispositivo',
      status: 'info',
      message: `${isAndroid ? 'Android' : isIOS ? 'iOS' : 'Desktop'} ${isMobile ? '(Mobile)' : '(Desktop)'}`,
      details: `Mobile: ${isMobile}, Android: ${isAndroid}, iOS: ${isIOS}`
    });
    updateProgress();

    // Teste 4: Verificar Web Speech Recognition
    addLog('🎤 Verificando Web Speech Recognition...', 'info', 'speech');
    const hasRecognition = !!(window.SpeechRecognition || window.webkitSpeechRecognition);
    results.push({
      name: 'Speech Recognition',
      status: hasRecognition ? 'success' : 'error',
      message: hasRecognition ? 'Disponível' : 'Não disponível',
      details: `SpeechRecognition: ${typeof window.SpeechRecognition}, webkitSpeechRecognition: ${typeof window.webkitSpeechRecognition}`
    });
    updateProgress();

    // Teste 5: Verificar Speech Synthesis
    addLog('🔊 Verificando Speech Synthesis...', 'info', 'audio');
    const hasSynthesis = !!window.speechSynthesis;
    results.push({
      name: 'Speech Synthesis',
      status: hasSynthesis ? 'success' : 'error',
      message: hasSynthesis ? 'Disponível' : 'Não disponível',
      details: `speechSynthesis: ${typeof window.speechSynthesis}`
    });
    updateProgress();

    // Teste 6: Verificar permissões
    addLog('🔐 Verificando permissões...', 'info', 'system');
    try {
      if (navigator.permissions) {
        const micPermission = await navigator.permissions.query({ name: 'microphone' as PermissionName });
        results.push({
          name: 'Permissão de Microfone',
          status: micPermission.state === 'granted' ? 'success' : micPermission.state === 'prompt' ? 'warning' : 'error',
          message: micPermission.state,
          details: `Estado: ${micPermission.state}`
        });
      } else {
        results.push({
          name: 'Permissão de Microfone',
          status: 'warning',
          message: 'API de permissões não disponível',
          details: 'Não é possível verificar permissões automaticamente'
        });
      }
    } catch (error) {
      results.push({
        name: 'Permissão de Microfone',
        status: 'error',
        message: 'Erro ao verificar permissões',
        details: String(error)
      });
    }
    updateProgress();

    // Teste 7: Verificar suporte do hook
    addLog('⚙️ Verificando suporte do sistema...', 'info', 'system');
    results.push({
      name: 'Sistema Suportado',
      status: isSupported ? 'success' : 'error',
      message: isSupported ? 'Sistema suportado' : 'Sistema não suportado',
      details: `isSupported: ${isSupported}`
    });
    updateProgress();

    // Teste 8: Verificar estado da conexão
    addLog('🔗 Verificando estado da conexão...', 'info', 'system');
    results.push({
      name: 'Estado da Conexão',
      status: isConnected ? 'success' : 'warning',
      message: isConnected ? 'Conectado' : 'Desconectado',
      details: `isConnected: ${isConnected}`
    });
    updateProgress();

    // Teste 9: Verificar erros atuais
    addLog('❌ Verificando erros atuais...', 'info', 'system');
    results.push({
      name: 'Erros Atuais',
      status: error ? 'error' : 'success',
      message: error || 'Nenhum erro',
      details: error || 'Sistema funcionando normalmente'
    });
    updateProgress();

    // Teste 10: Verificar MediaDevices
    addLog('🎙️ Verificando MediaDevices...', 'info', 'audio');
    try {
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        results.push({
          name: 'MediaDevices',
          status: 'success',
          message: 'getUserMedia disponível',
          details: 'API de mídia disponível'
        });
      } else {
        results.push({
          name: 'MediaDevices',
          status: 'error',
          message: 'getUserMedia não disponível',
          details: 'API de mídia não suportada'
        });
      }
    } catch (error) {
      results.push({
        name: 'MediaDevices',
        status: 'error',
        message: 'Erro ao verificar MediaDevices',
        details: String(error)
      });
    }
    updateProgress();

    // Teste 11: Verificar vozes disponíveis
    addLog('🗣️ Verificando vozes disponíveis...', 'info', 'audio');
    if (window.speechSynthesis) {
      const voices = window.speechSynthesis.getVoices();
      const ptBRVoices = voices.filter(voice => voice.lang.startsWith('pt'));
      
      results.push({
        name: 'Vozes Disponíveis',
        status: ptBRVoices.length > 0 ? 'success' : 'warning',
        message: `${voices.length} vozes (${ptBRVoices.length} em português)`,
        details: `Total: ${voices.length}, PT-BR: ${ptBRVoices.length}`
      });
    } else {
      results.push({
        name: 'Vozes Disponíveis',
        status: 'error',
        message: 'Speech Synthesis não disponível',
        details: 'Não é possível verificar vozes'
      });
    }
    updateProgress();

    // Teste 12: Verificar logs de debug
    addLog('📊 Verificando sistema de logs...', 'info', 'system');
    results.push({
      name: 'Sistema de Debug',
      status: logs.length > 0 ? 'success' : 'warning',
      message: `${logs.length} logs registrados`,
      details: `Logs ativos: ${logs.length}, Visível: ${isVisible}`
    });
    updateProgress();

    setDiagnostics(results);
    setIsRunning(false);
    addLog('✅ Diagnóstico completo finalizado', 'success', 'system');
  };

  const testConnection = async () => {
    addLog('🔗 Testando conexão do sistema...', 'info', 'system');
    try {
      if (!isConnected) {
        await initialize();
        addLog('✅ Sistema inicializado com sucesso', 'success', 'system');
      } else {
        addLog('ℹ️ Sistema já está conectado', 'info', 'system');
      }
    } catch (error) {
      addLog(`❌ Erro ao inicializar sistema: ${error}`, 'error', 'system');
    }
  };

  const testListening = async () => {
    addLog('🎤 Testando escuta...', 'info', 'speech');
    try {
      if (!isListening) {
        await startListening();
        addLog('✅ Escuta iniciada com sucesso', 'success', 'speech');
      } else {
        stopListening();
        addLog('⏹️ Escuta interrompida', 'info', 'speech');
      }
    } catch (error) {
      addLog(`❌ Erro ao testar escuta: ${error}`, 'error', 'speech');
    }
  };

  return (
    <div className="p-4 space-y-4">
      <Card>
        <CardHeader>
          <CardTitle className="flex items-center gap-2">
            <Settings className="w-5 h-5" />
            Diagnóstico Avançado do Sistema
          </CardTitle>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="diagnostics" className="w-full">
            <TabsList className="grid w-full grid-cols-3">
              <TabsTrigger value="diagnostics">Diagnósticos</TabsTrigger>
              <TabsTrigger value="status">Status Atual</TabsTrigger>
              <TabsTrigger value="tests">Testes Manuais</TabsTrigger>
            </TabsList>

            <TabsContent value="diagnostics" className="space-y-4">
              <div className="flex gap-2">
                <Button 
                  onClick={runDiagnostics} 
                  disabled={isRunning}
                  className="flex items-center gap-2"
                >
                  {isRunning ? <RefreshCw className="w-4 h-4 animate-spin" /> : <Play className="w-4 h-4" />}
                  {isRunning ? 'Executando...' : 'Executar Diagnósticos'}
                </Button>
                <Button onClick={clearLogs} variant="outline">
                  Limpar Logs
                </Button>
              </div>

              {isRunning && (
                <div className="space-y-2">
                  <div className="flex justify-between text-sm">
                    <span>Progresso do diagnóstico</span>
                    <span>{Math.round(progress)}%</span>
                  </div>
                  <Progress value={progress} className="w-full" />
                </div>
              )}

              {diagnostics.length > 0 && (
                <div className="space-y-2">
                  <h3 className="font-semibold">Resultados:</h3>
                  {diagnostics.map((result, index) => (
                    <div key={index} className={`p-3 rounded-lg border ${getStatusColor(result.status)}`}>
                      <div className="flex items-center gap-2 mb-1">
                        {getStatusIcon(result.status)}
                        <span className="font-medium">{result.name}</span>
                        <Badge variant="outline">{result.message}</Badge>
                      </div>
                      {result.details && (
                        <p className="text-xs opacity-75 ml-6">{result.details}</p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </TabsContent>

            <TabsContent value="status" className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Estado da Conexão</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-2">
                      {isConnected ? <CheckCircle className="w-4 h-4 text-green-500" /> : <XCircle className="w-4 h-4 text-red-500" />}
                      <span>{isConnected ? 'Conectado' : 'Desconectado'}</span>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Estado da Escuta</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-2">
                      <Mic className={`w-4 h-4 ${isListening ? 'text-green-500' : 'text-gray-400'}`} />
                      <span>{isListening ? 'Escutando' : 'Inativo'}</span>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Estado da Fala</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-2">
                      <Volume2 className={`w-4 h-4 ${isSpeaking ? 'text-blue-500' : 'text-gray-400'}`} />
                      <span>{isSpeaking ? 'Falando' : 'Silencioso'}</span>
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Logs de Debug</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <div className="flex items-center gap-2">
                      <Info className="w-4 h-4 text-blue-500" />
                      <span>{logs.length} logs registrados</span>
                    </div>
                  </CardContent>
                </Card>
              </div>

              {error && (
                <Card className="border-red-200 bg-red-50">
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm text-red-800">Erro Atual</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-red-700">{error}</p>
                  </CardContent>
                </Card>
              )}

              {userTranscript && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Última Transcrição do Usuário</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm">{userTranscript}</p>
                  </CardContent>
                </Card>
              )}

              {jesusTranscript && (
                <Card>
                  <CardHeader className="pb-2">
                    <CardTitle className="text-sm">Última Resposta do Jesus</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm">{jesusTranscript}</p>
                  </CardContent>
                </Card>
              )}
            </TabsContent>

            <TabsContent value="tests" className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <Button onClick={testConnection} className="w-full">
                  <Wifi className="w-4 h-4 mr-2" />
                  Testar Conexão
                </Button>
                
                <Button onClick={testListening} className="w-full">
                  {isListening ? <Square className="w-4 h-4 mr-2" /> : <Mic className="w-4 h-4 mr-2" />}
                  {isListening ? 'Parar Escuta' : 'Testar Escuta'}
                </Button>
              </div>
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Debug Panel */}
      <DebugPanel 
        logs={logs}
        isVisible={isVisible}
        onToggle={toggleVisibility}
        onClear={clearLogs}
      />
    </div>
  );
}