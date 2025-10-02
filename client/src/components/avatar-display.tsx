import { useState, useEffect } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { Button } from "@/components/ui/button";

interface AvatarDisplayProps {
  isAISpeaking: boolean;
  voiceMode: boolean;
  onToggleVoice: () => void;
}

export default function AvatarDisplay({ 
  isAISpeaking, 
  voiceMode, 
  onToggleVoice 
}: AvatarDisplayProps) {
  const [mouthAnimation, setMouthAnimation] = useState(0);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    
    if (isAISpeaking) {
      interval = setInterval(() => {
        setMouthAnimation(prev => (prev + 1) % 4);
      }, 300);
    } else {
      setMouthAnimation(0);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isAISpeaking]);

  const getFaceEmoji = () => {
    if (!isAISpeaking) return "😐";
    
    switch (mouthAnimation) {
      case 0: return "😮";
      case 1: return "😯";
      case 2: return "🗣️";
      case 3: return "😲";
      default: return "😐";
    }
  };

  return (
    <div className="w-80 bg-gradient-to-br from-slate-900/80 to-slate-800/80 rounded-2xl p-6 border border-slate-600 shadow-xl">
      {/* Avatar Face */}
      <div className="relative mb-6">
        <div className="w-48 h-48 mx-auto rounded-full bg-gradient-to-br from-blue-500 to-purple-600 p-1 shadow-2xl">
          <div className="w-full h-full rounded-full bg-gradient-to-br from-slate-700 to-slate-800 flex items-center justify-center">
            <div className="text-center">
              {/* Eyes */}
              <div className="flex justify-center space-x-4 mb-4">
                <div className={`w-6 h-6 rounded-full bg-white transition-all duration-200 ${
                  isAISpeaking ? 'animate-pulse' : ''
                }`}>
                  <div className="w-4 h-4 rounded-full bg-blue-600 mx-auto mt-1"></div>
                </div>
                <div className={`w-6 h-6 rounded-full bg-white transition-all duration-200 ${
                  isAISpeaking ? 'animate-pulse' : ''
                }`}>
                  <div className="w-4 h-4 rounded-full bg-blue-600 mx-auto mt-1"></div>
                </div>
              </div>
              
              {/* Mouth with Lip Sync */}
              <div className="text-4xl transition-all duration-200">
                {getFaceEmoji()}
              </div>
            </div>
          </div>
        </div>
        
        {/* Status Indicator */}
        <div className={`absolute -bottom-2 -right-2 w-8 h-8 rounded-full border-4 border-white shadow-lg transition-all duration-300 ${
          isAISpeaking 
            ? 'bg-red-500 animate-pulse' 
            : voiceMode 
              ? 'bg-green-500' 
              : 'bg-gray-400'
        }`}></div>
        
        {/* Sound Waves when speaking */}
        {isAISpeaking && (
          <div className="absolute inset-0 pointer-events-none">
            <div className="absolute inset-0 rounded-full border-2 border-blue-400 opacity-30 animate-ping"></div>
            <div className="absolute inset-4 rounded-full border-2 border-purple-400 opacity-40 animate-ping animation-delay-200"></div>
            <div className="absolute inset-8 rounded-full border-2 border-pink-400 opacity-50 animate-ping animation-delay-400"></div>
          </div>
        )}
      </div>

      {/* Avatar Info */}
      <div className="text-center mb-4">
        <h3 className="text-xl font-bold text-white mb-2">IntelliAssistente</h3>
        <p className="text-sm text-slate-300">
          {isAISpeaking 
            ? '🗣️ Falando com você...' 
            : voiceMode 
              ? '🎧 Escutando e pronto para responder' 
              : '💬 Modo texto ativo'
          }
        </p>
      </div>

      {/* Controls */}
      <Button
        onClick={onToggleVoice}
        variant={voiceMode ? "default" : "outline"}
        className={`w-full transition-all duration-300 ${
          voiceMode 
            ? 'bg-gradient-to-r from-blue-600 to-purple-600 hover:from-blue-700 hover:to-purple-700 text-white shadow-lg' 
            : 'border-slate-500 text-slate-300 hover:text-white hover:border-slate-400 hover:bg-slate-700'
        }`}
      >
        {voiceMode ? (
          <>
            <Volume2 className="w-4 h-4 mr-2" />
            Voz Ativa
          </>
        ) : (
          <>
            <VolumeX className="w-4 h-4 mr-2" />
            Ativar Voz
          </>
        )}
      </Button>
      
      {/* Audio Level Visualization */}
      {isAISpeaking && (
        <div className="flex justify-center items-end space-x-1 h-8 mt-3">
          {[...Array(8)].map((_, i) => (
            <div
              key={i}
              className={`w-2 bg-gradient-to-t from-blue-500 to-purple-500 rounded-full transition-all duration-150 ${
                mouthAnimation === i % 4 ? 'h-8' : 'h-2'
              }`}
              style={{
                animationDelay: `${i * 0.1}s`
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}