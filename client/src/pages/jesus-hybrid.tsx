/**
 * Jesus Hybrid Page - Sistema híbrido inteligente
 * Usa automaticamente OpenAI para PC e soluções locais para Android
 */

import { useState } from 'react';
import { Settings, Smartphone, Monitor, Zap } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { useQuery } from '@tanstack/react-query';
import { Settings as SettingsType } from '@shared/schema-sqlite';
import { useI18n } from '@/lib/i18n';
import HybridJesusChat from '@/components/HybridJesusChat';
import VideoAvatar from '@/components/video-avatar';
import DirectCamera from '@/components/direct-camera';

export default function JesusHybridPage() {
  const [showCamera, setShowCamera] = useState(false);
  const [showDebugInfo, setShowDebugInfo] = useState(false);
  const { t } = useI18n();
  
  // Fetch dynamic settings for the character (public endpoint)
  const { data: settings, isLoading } = useQuery<SettingsType>({
    queryKey: ['/api/settings/public'],
  });

  // Get the active character based on currentCharacterId or isActive flag
  const activeCharacter = settings 
    ? (settings.characters?.find(c => c.id === settings.currentCharacterId) || 
       settings.characters?.find(c => c.isActive) || 
       settings.characters?.[0])
    : undefined;

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-blue-900 via-purple-900 to-indigo-900 flex items-center justify-center">
        <div className="text-center text-white">
          <div className="animate-spin text-6xl mb-4">✨</div>
          <p className="text-xl">Carregando Jesus IA Híbrido...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-blue-900 via-purple-900 to-indigo-900 p-4">
      <div className="container mx-auto max-w-6xl">
        
        {/* Header */}
        <div className="text-center mb-8">
          <div className="flex items-center justify-center space-x-3 mb-4">
            <div className="text-6xl">✨</div>
            <div>
              <h1 className="text-4xl font-bold text-white">
                {activeCharacter?.characterName || 'Jesus IA'}
              </h1>
              <p className="text-blue-200 text-lg">Sistema Híbrido Inteligente</p>
            </div>
          </div>

          {/* Technology badges */}
          <div className="flex flex-wrap justify-center gap-2 mb-6">
            <Badge variant="secondary" className="bg-blue-500/20 text-blue-200 border-blue-400">
              <Monitor className="w-4 h-4 mr-1" />
              OpenAI para PC
            </Badge>
            <Badge variant="secondary" className="bg-green-500/20 text-green-200 border-green-400">
              <Smartphone className="w-4 h-4 mr-1" />
              Local para Android
            </Badge>
            <Badge variant="secondary" className="bg-purple-500/20 text-purple-200 border-purple-400">
              <Zap className="w-4 h-4 mr-1" />
              Detecção Automática
            </Badge>
          </div>

          {/* Description */}
          <p className="text-blue-200 max-w-2xl mx-auto">
            {activeCharacter?.description || 
             'Sistema inteligente que escolhe automaticamente a melhor tecnologia para seu dispositivo. OpenAI para PC (melhor qualidade) e soluções locais gratuitas para Android.'}
          </p>
        </div>

        <div className="grid lg:grid-cols-2 gap-8">
          
          {/* Left Column - Chat Interface */}
          <div className="space-y-6">
            
            {/* Main Chat Component */}
            <HybridJesusChat 
              autoStart={true}
              showDebugInfo={showDebugInfo}
              className="w-full"
            />

            {/* Controls */}
            <Card className="bg-white/10 backdrop-blur border-white/20">
              <CardHeader>
                <CardTitle className="text-white text-lg flex items-center">
                  <Settings className="w-5 h-5 mr-2" />
                  Controles
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                
                {/* Camera toggle */}
                <div className="flex items-center justify-between">
                  <span className="text-white">Câmera do usuário</span>
                  <Button
                    onClick={() => setShowCamera(!showCamera)}
                    variant={showCamera ? "default" : "outline"}
                    size="sm"
                  >
                    {showCamera ? 'Desativar' : 'Ativar'} Câmera
                  </Button>
                </div>

                {/* Debug toggle */}
                <div className="flex items-center justify-between">
                  <span className="text-white">Informações de debug</span>
                  <Button
                    onClick={() => setShowDebugInfo(!showDebugInfo)}
                    variant={showDebugInfo ? "default" : "outline"}
                    size="sm"
                  >
                    {showDebugInfo ? 'Ocultar' : 'Mostrar'} Debug
                  </Button>
                </div>

              </CardContent>
            </Card>

            {/* Technology Info */}
            <Card className="bg-white/10 backdrop-blur border-white/20">
              <CardHeader>
                <CardTitle className="text-white text-lg">
                  🚀 Tecnologia Híbrida
                </CardTitle>
              </CardHeader>
              <CardContent className="text-white space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  
                  {/* PC Technology */}
                  <div className="bg-blue-500/20 p-4 rounded-lg border border-blue-400/30">
                    <h4 className="font-semibold mb-2 flex items-center">
                      <Monitor className="w-4 h-4 mr-2" />
                      PC/Desktop
                    </h4>
                    <ul className="text-sm text-blue-200 space-y-1">
                      <li>• OpenAI Realtime API</li>
                      <li>• Qualidade máxima</li>
                      <li>• Baixa latência</li>
                      <li>• Voz natural</li>
                    </ul>
                  </div>

                  {/* Android Technology */}
                  <div className="bg-green-500/20 p-4 rounded-lg border border-green-400/30">
                    <h4 className="font-semibold mb-2 flex items-center">
                      <Smartphone className="w-4 h-4 mr-2" />
                      Android
                    </h4>
                    <ul className="text-sm text-green-200 space-y-1">
                      <li>• Whisper Local (STT)</li>
                      <li>• TinyLlama/Phi-3 (LLM)</li>
                      <li>• Web Speech API (TTS)</li>
                      <li>• 100% Gratuito</li>
                    </ul>
                  </div>

                </div>

                <div className="text-center text-sm text-gray-300 mt-4">
                  O sistema detecta automaticamente seu dispositivo e usa a melhor tecnologia disponível.
                </div>
              </CardContent>
            </Card>

          </div>

          {/* Right Column - Avatar and Camera */}
          <div className="space-y-6">
            
            {/* Jesus Avatar */}
            <Card className="bg-white/10 backdrop-blur border-white/20">
              <CardHeader>
                <CardTitle className="text-white text-lg text-center">
                  ✨ {activeCharacter?.characterName || 'Jesus'}
                </CardTitle>
              </CardHeader>
              <CardContent className="p-0">
                <VideoAvatar 
                  character={activeCharacter}
                  className="w-full h-64 rounded-b-lg"
                />
              </CardContent>
            </Card>

            {/* User Camera */}
            {showCamera && (
              <Card className="bg-white/10 backdrop-blur border-white/20">
                <CardHeader>
                  <CardTitle className="text-white text-lg text-center">
                    📹 Sua Câmera
                  </CardTitle>
                </CardHeader>
                <CardContent className="p-0">
                  <DirectCamera className="w-full h-64 rounded-b-lg" />
                </CardContent>
              </Card>
            )}

            {/* Instructions */}
            <Card className="bg-white/10 backdrop-blur border-white/20">
              <CardHeader>
                <CardTitle className="text-white text-lg">
                  📋 Como usar
                </CardTitle>
              </CardHeader>
              <CardContent className="text-white space-y-3">
                <ol className="list-decimal list-inside space-y-2 text-sm">
                  <li>Clique em "🚀 Conectar" para inicializar</li>
                  <li>O sistema detecta automaticamente seu dispositivo</li>
                  <li>Pressione o botão do microfone para falar</li>
                  <li>Jesus responderá automaticamente</li>
                  <li>Use os controles para personalizar a experiência</li>
                </ol>

                <div className="mt-4 p-3 bg-yellow-500/20 border border-yellow-400/30 rounded-lg">
                  <p className="text-yellow-200 text-sm">
                    <strong>💡 Dica:</strong> Em Android, todas as funcionalidades são gratuitas e funcionam offline após o carregamento inicial.
                  </p>
                </div>
              </CardContent>
            </Card>

          </div>

        </div>

        {/* Footer */}
        <div className="mt-8 text-center text-gray-400 text-sm">
          <p>
            {settings?.footerText || 'Jesus IA - Sistema Híbrido Inteligente'}
          </p>
          <p className="mt-2">
            Tecnologia adaptativa: OpenAI para PC • Local para Android • Detecção automática
          </p>
        </div>

      </div>
    </div>
  );
}