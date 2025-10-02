import { useState, useEffect } from "react";

interface SimpleAvatarProps {
  isAISpeaking: boolean;
  voiceMode: boolean;
}

export default function SimpleAvatar({ isAISpeaking, voiceMode }: SimpleAvatarProps) {
  const [mouthState, setMouthState] = useState(0);

  useEffect(() => {
    let interval: NodeJS.Timeout;
    
    if (isAISpeaking) {
      interval = setInterval(() => {
        setMouthState(prev => (prev + 1) % 3);
      }, 300);
    } else {
      setMouthState(0);
    }

    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isAISpeaking]);

  const getMouth = () => {
    if (!isAISpeaking) return "😐";
    switch (mouthState) {
      case 0: return "😮";
      case 1: return "🗣️";
      case 2: return "😯";
      default: return "😐";
    }
  };

  return (
    <div className="flex flex-col items-center p-4 bg-slate-800 rounded-lg border border-slate-600">
      {/* Avatar Face */}
      <div className="relative mb-4">
        <div className="w-32 h-32 rounded-full bg-gradient-to-br from-blue-500 to-purple-600 flex items-center justify-center shadow-xl">
          <div className="text-center">
            {/* Eyes */}
            <div className="flex justify-center space-x-2 mb-2">
              <div className={`text-lg ${isAISpeaking ? 'animate-pulse' : ''}`}>👁️</div>
              <div className={`text-lg ${isAISpeaking ? 'animate-pulse' : ''}`}>👁️</div>
            </div>
            {/* Mouth */}
            <div className="text-2xl">{getMouth()}</div>
          </div>
        </div>
        
        {/* Status indicator */}
        <div className={`absolute -bottom-1 -right-1 w-6 h-6 rounded-full border-2 border-white ${
          isAISpeaking ? 'bg-red-500 animate-pulse' : voiceMode ? 'bg-green-500' : 'bg-gray-400'
        }`}></div>
      </div>

      {/* Status text */}
      <div className="text-center">
        <p className="text-sm text-white font-medium">IA Assistant</p>
        <p className="text-xs text-slate-300">
          {isAISpeaking ? 'Falando...' : voiceMode ? 'Escutando' : 'Aguardando'}
        </p>
      </div>

      {/* Sound waves when speaking */}
      {isAISpeaking && (
        <div className="flex justify-center items-end space-x-1 h-4 mt-2">
          {[...Array(5)].map((_, i) => (
            <div
              key={i}
              className="w-1 bg-blue-400 rounded-full animate-pulse"
              style={{
                height: `${Math.random() * 12 + 4}px`,
                animationDelay: `${i * 0.1}s`
              }}
            />
          ))}
        </div>
      )}
    </div>
  );
}