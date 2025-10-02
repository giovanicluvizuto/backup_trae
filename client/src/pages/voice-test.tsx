import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Volume2, Play, Pause } from 'lucide-react';

interface Voice {
  name: string;
  description: string;
}

export default function VoiceTest() {
  const [voices, setVoices] = useState<Voice[]>([]);
  const [currentlyPlaying, setCurrentlyPlaying] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  const testText = "Olá, esta é uma demonstração da minha voz. Como você está hoje?";

  useEffect(() => {
    fetchVoices();
  }, []);

  const fetchVoices = async () => {
    try {
      const response = await fetch('/api/male-voices');
      const data = await response.json();
      setVoices(data.voices);
    } catch (error) {
      console.error('Erro ao buscar vozes:', error);
    } finally {
      setLoading(false);
    }
  };

  const playVoice = async (voiceName: string) => {
    if (currentlyPlaying === voiceName) {
      setCurrentlyPlaying(null);
      return;
    }

    try {
      setCurrentlyPlaying(voiceName);
      
      const response = await fetch('/api/generate-audio', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          text: testText,
          voiceName: voiceName
        }),
      });

      if (!response.ok) {
        throw new Error('Erro ao gerar áudio');
      }

      const data = await response.json();
      
      if (data.success && data.audioContent) {
        const audio = new Audio(`data:audio/mp3;base64,${data.audioContent}`);
        
        audio.onended = () => {
          setCurrentlyPlaying(null);
        };
        
        audio.onerror = () => {
          setCurrentlyPlaying(null);
          console.error('Erro ao reproduzir áudio');
        };
        
        await audio.play();
      }
    } catch (error) {
      console.error('Erro ao testar voz:', error);
      setCurrentlyPlaying(null);
    }
  };

  if (loading) {
    return (
      <div className="container mx-auto p-6">
        <div className="text-center">Carregando vozes disponíveis...</div>
      </div>
    );
  }

  return (
    <div className="container mx-auto p-6 max-w-4xl">
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Teste de Vozes Masculinas</h1>
        <p className="text-gray-600">
          Clique no botão de reprodução para ouvir cada voz disponível.
        </p>
        <p className="text-sm text-gray-500 mt-2">
          Texto de teste: "{testText}"
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {voices.map((voice) => (
          <Card key={voice.name} className="hover:shadow-lg transition-shadow">
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <Volume2 className="h-5 w-5" />
                {voice.name}
              </CardTitle>
              <CardDescription>{voice.description}</CardDescription>
            </CardHeader>
            <CardContent>
              <Button
                onClick={() => playVoice(voice.name)}
                disabled={currentlyPlaying !== null && currentlyPlaying !== voice.name}
                className="w-full"
                variant={currentlyPlaying === voice.name ? "secondary" : "default"}
              >
                {currentlyPlaying === voice.name ? (
                  <>
                    <Pause className="h-4 w-4 mr-2" />
                    Reproduzindo...
                  </>
                ) : (
                  <>
                    <Play className="h-4 w-4 mr-2" />
                    Testar Voz
                  </>
                )}
              </Button>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="mt-8 p-4 bg-blue-50 rounded-lg">
        <h3 className="font-semibold mb-2">Como usar:</h3>
        <ol className="list-decimal list-inside space-y-1 text-sm">
          <li>Clique em "Testar Voz" para ouvir cada opção</li>
          <li>As vozes "Wavenet" e "Neural2" são mais naturais</li>
          <li>As vozes "Standard" são mais básicas mas funcionais</li>
          <li>Depois de escolher, informe qual prefere para configurar no sistema</li>
        </ol>
      </div>
    </div>
  );
}