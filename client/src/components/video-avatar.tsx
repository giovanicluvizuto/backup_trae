import { useState, useEffect, useRef } from 'react';

interface VideoAvatarProps {
  isAISpeaking?: boolean;
  voiceMode?: boolean;
  currentResponse?: string;
  videoUrl?: string;
}

const VideoAvatar: React.FC<VideoAvatarProps> = ({ 
  isAISpeaking = false, 
  voiceMode = false, 
  currentResponse = "",
  videoUrl 
}) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isVideoLoaded, setIsVideoLoaded] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  
  // Usar apenas o caminho público
  const videoPath = videoUrl || '/uploads/videos/Jesus_5Seg.mp4';

  const [currentWordIndex, setCurrentWordIndex] = useState(0);
  const [words, setWords] = useState<string[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [videoInitialized, setVideoInitialized] = useState(false);

  // Inicializar vídeo automaticamente quando entrar no modo de voz
  useEffect(() => {
    const initializeVideo = async () => {
      const video = videoRef.current;
      if (!video || !voiceMode) return;

      try {
        // Tentar inicializar o vídeo quando entrar no modo de voz
        await video.play();
        video.pause();
        video.currentTime = 0;
        setVideoInitialized(true);
        console.log('🎬 Vídeo inicializado automaticamente');
      } catch (error) {
        console.log('🎬 Aguardando primeira interação para inicializar vídeo');
        // Se não conseguir inicializar automaticamente, vai tentar na primeira reprodução
        setVideoInitialized(false);
      }
    };

    if (voiceMode) {
      initializeVideo();
    }
  }, [voiceMode]);

  // Dividir a resposta em palavras quando a IA começar a falar
  useEffect(() => {
    if (isAISpeaking && currentResponse) {
      const responseWords = currentResponse.split(' ').filter(word => word.trim());
      setWords(responseWords);
      setCurrentWordIndex(0);
    } else {
      setWords([]);
      setCurrentWordIndex(0);
    }
  }, [isAISpeaking, currentResponse]);

  // Controlar o vídeo baseado nas palavras
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !isAISpeaking || words.length === 0) {
      if (video) {
        video.pause();
        video.currentTime = 0;
      }
      setIsPlaying(false);
      return;
    }

    let wordInterval: NodeJS.Timeout;

    const playWordSync = async () => {
      if (currentWordIndex < words.length) {
        try {
          // Play para a palavra atual
          await video.play();
          setIsPlaying(true);
          setVideoInitialized(true); // Marcar como inicializado na primeira reprodução
          
          // Duração baseada no tamanho da palavra (entre 200-600ms)
          const wordDuration = Math.max(200, Math.min(600, words[currentWordIndex].length * 80));
          
          setTimeout(() => {
            try {
              // Pause após a duração da palavra
              video.pause();
              setIsPlaying(false);
              
              // Pequena pausa entre palavras (100ms)
              setTimeout(() => {
                setCurrentWordIndex(prev => prev + 1);
              }, 100);
            } catch (error) {
              // Ignorar erros de pause
            }
          }, wordDuration);
        } catch (error) {
          console.log('🎬 Aguardando interação do usuário para reproduzir vídeo');
        }
      } else {
        try {
          // Fim da frase - resetar
          video.pause();
          video.currentTime = 0;
          setIsPlaying(false);
          setCurrentWordIndex(0);
        } catch (error) {
          // Ignorar erros de pause
        }
      }
    };

    if (currentWordIndex < words.length) {
      playWordSync();
    }

  }, [currentWordIndex, words, isAISpeaking]);

  // Resetar vídeo quando parar de falar
  useEffect(() => {
    const video = videoRef.current;
    if (!isAISpeaking && video) {
      try {
        video.pause();
        video.currentTime = 0;
        setIsPlaying(false);
        setCurrentWordIndex(0);
      } catch (error) {
        // Ignorar erros de reset
      }
    }
  }, [isAISpeaking]);

  return (
    <div className="flex flex-col items-center space-y-4">
      {/* Container do Avatar */}
      <div className="relative">
        <div className="w-32 h-32 rounded-full overflow-hidden border-4 border-slate-600 bg-slate-800 relative">
          {/* Indicador de erro */}
          {videoError && (
            <div className="absolute inset-0 bg-red-500/20 flex items-center justify-center z-10">
              <span className="text-red-400 text-xs">❌ Erro</span>
            </div>
          )}
          
          {/* Indicador de carregamento */}
          {!isVideoLoaded && !videoError && (
            <div className="absolute inset-0 bg-blue-500/20 flex items-center justify-center z-10">
              <span className="text-blue-400 text-xs">⏳ Carregando...</span>
            </div>
          )}
          
          {/* Vídeo do Avatar */}
          <video
            ref={videoRef}
            className="w-full h-full object-cover"
            muted
            playsInline
            preload="auto"
            onError={(e) => {
              setVideoError("Erro ao carregar vídeo");
            }}
            onLoadedData={() => {
              setIsVideoLoaded(true);
              setVideoError(null);
            }}
            onCanPlay={() => {
              // Vídeo pronto para reprodução
            }}
          >
            <source src={videoPath} type="video/mp4" />
            Seu navegador não suporta vídeo HTML5.
          </video>
          
          
          
        </div>
      </div>
      
      {/* Info do Avatar */}
      <div className="text-center">
        <h3 className="text-lg font-bold text-white mb-1">Jesus IA</h3>
        <p className="text-sm text-slate-300">
          {isAISpeaking 
            ? 'Respondendo...' 
            : voiceMode 
              ? 'Escutando atentamente' 
              : 'Aguardando...'
          }
        </p>
      </div>
    </div>
  );
}

export default VideoAvatar;