import { useState, useRef, useEffect } from "react";
import { Send, Mic, Smile } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { useSpeech } from "@/hooks/use-speech";

interface ChatInputProps {
  onSendMessage: (content: string) => void;
  isVoiceMode?: boolean;
  disabled?: boolean;
}

export default function ChatInput({
  onSendMessage,
  isVoiceMode = false,
  disabled = false,
}: ChatInputProps) {
  const [message, setMessage] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const { startListening, stopListening, isListening, transcript, isSupported } = useSpeech();

  useEffect(() => {
    if (transcript && !isListening) {
      setMessage(transcript);
    }
  }, [transcript, isListening]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedMessage = message.trim();
    if (!trimmedMessage || disabled) return;

    onSendMessage(trimmedMessage);
    setMessage("");
    
    // Reset textarea height
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSubmit(e);
    }
  };

  const handleVoiceToggle = () => {
    if (!isSupported) return;
    
    if (isListening) {
      stopListening();
      setIsRecording(false);
    } else {
      startListening();
      setIsRecording(true);
    }
  };

  const autoResizeTextarea = () => {
    if (textareaRef.current) {
      textareaRef.current.style.height = "auto";
      textareaRef.current.style.height = textareaRef.current.scrollHeight + "px";
    }
  };

  useEffect(() => {
    autoResizeTextarea();
  }, [message]);

  return (
    <form onSubmit={handleSubmit} className="flex items-end space-x-4">
      {/* Voice Recording Indicator */}
      {isRecording && (
        <div className="flex items-center space-x-2 px-3 py-2 bg-amber-500/20 rounded-lg border border-amber-500/30">
          <div className="flex space-x-1">
            {[...Array(5)].map((_, i) => (
              <div
                key={i}
                className={`voice-wave w-1 bg-amber-500 rounded-full`}
                style={{ animationDelay: `${i * 0.1}s` }}
              />
            ))}
          </div>
          <span className="text-amber-400 text-sm font-medium">Gravando...</span>
        </div>
      )}

      {/* Text Input */}
      <div className="flex-1 relative">
        <Textarea
          ref={textareaRef}
          placeholder="Digite sua mensagem ou use o microfone..."
          value={message}
          onChange={(e) => setMessage(e.target.value)}
          onKeyDown={handleKeyDown}
          disabled={disabled}
          className="chat-input w-full p-4 pr-12 rounded-2xl resize-none text-white placeholder-slate-400 focus:outline-none transition-all min-h-[56px] max-h-[200px]"
          rows={1}
        />

        {/* Emoji Button */}
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="absolute right-3 top-1/2 transform -translate-y-1/2 text-slate-400 hover:text-white transition-colors"
        >
          <Smile className="h-4 w-4" />
        </Button>
      </div>

      {/* Voice Button */}
      {isSupported && (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          onClick={handleVoiceToggle}
          disabled={disabled}
          className={`p-3 rounded-xl transition-colors ${
            isRecording
              ? "bg-red-500 hover:bg-red-600 text-white"
              : "bg-slate-700 hover:bg-slate-600 text-slate-300"
          }`}
        >
          <Mic className="h-4 w-4" />
        </Button>
      )}

      {/* Send Button */}
      <Button
        type="submit"
        disabled={!message.trim() || disabled}
        className="p-3 bg-gradient-to-r from-brand-500 to-accent-color hover:from-brand-600 hover:to-accent-600 disabled:from-slate-600 disabled:to-slate-600 rounded-xl transition-all transform hover:scale-105 disabled:hover:scale-100"
      >
        <Send className="h-4 w-4 text-white" />
      </Button>
    </form>
  );
}
