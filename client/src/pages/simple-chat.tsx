import { useState, useRef, useEffect } from "react";
import { Bot, User, Mic, Send, Smile } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ScrollArea } from "@/components/ui/scroll-area";
import { useSimpleSpeech } from "@/hooks/use-simple-speech";
import { useSimpleWebSocket } from "@/hooks/use-simple-websocket";

export default function SimpleChatPage() {
  const [message, setMessage] = useState("");
  const [isRecording, setIsRecording] = useState(false);
  const [chatId] = useState(1); // Fixed chat ID for simplicity
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  
  const { 
    startListening, 
    stopListening, 
    isListening, 
    transcript, 
    isSupported: speechSupported,
    speak 
  } = useSimpleSpeech();
  
  const { sendMessage, messages, isConnected } = useSimpleWebSocket(chatId);

  // Update message when transcript is available
  useEffect(() => {
    if (transcript && !isListening) {
      console.log('📝 Setting transcript as message:', transcript);
      setMessage(transcript);
    }
  }, [transcript, isListening]);

  // Auto-scroll to bottom when new messages arrive
  useEffect(() => {
    if (scrollAreaRef.current) {
      scrollAreaRef.current.scrollTop = scrollAreaRef.current.scrollHeight;
    }
  }, [messages]);

  // Speak AI responses
  useEffect(() => {
    const lastMessage = messages[messages.length - 1];
    if (lastMessage && lastMessage.sender === "ai") {
      console.log('🔊 Speaking AI response:', lastMessage.content);
      speak(lastMessage.content);
    }
  }, [messages, speak]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedMessage = message.trim();
    if (!trimmedMessage || !isConnected) return;

    console.log('📤 Submitting message:', trimmedMessage);
    sendMessage(trimmedMessage);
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
    if (!speechSupported) return;
    
    if (isListening) {
      console.log('🛑 Stopping voice recording');
      stopListening();
      setIsRecording(false);
    } else {
      console.log('🎤 Starting voice recording');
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
    <div className="flex h-screen bg-slate-900 text-slate-50">
      <div className="flex-1 flex flex-col">
        {/* Chat Header */}
        <div className="border-b border-slate-700 p-4 bg-slate-800/30 backdrop-filter backdrop-blur-lg">
          <div className="flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-10 h-10 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center">
                <Bot className="text-white h-5 w-5" />
              </div>
              <div>
                <h2 className="font-semibold text-white">Jesus IA - Chat Simples</h2>
                <div className="flex items-center space-x-2">
                  <div className={`w-2 h-2 rounded-full ${isConnected ? 'bg-emerald-500' : 'bg-red-500'}`}></div>
                  <span className={`text-sm ${isConnected ? 'text-emerald-400' : 'text-red-400'}`}>
                    {isConnected ? "Conectado" : "Desconectado"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Chat Messages Area */}
        <ScrollArea className="flex-1 p-6" ref={scrollAreaRef}>
          <div className="max-w-4xl mx-auto space-y-6">
            {messages.length === 0 ? (
              /* Welcome Message */
              <div className="text-center py-8">
                <div className="w-16 h-16 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center mx-auto mb-4">
                  <Bot className="text-white text-xl" />
                </div>
                <h3 className="text-xl font-semibold text-white mb-2">
                  Bem-vindo ao Jesus IA!
                </h3>
                <p className="text-slate-400">
                  Fale comigo usando o microfone ou digite sua mensagem.
                </p>
              </div>
            ) : (
              messages.map((msg, index) => (
                <div
                  key={`${msg.id}-${index}`}
                  className={`flex items-start space-x-3 ${
                    msg.sender === "user" ? "justify-end" : ""
                  }`}
                >
                  {msg.sender === "ai" && (
                    <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-purple-600 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                      <Bot className="text-white text-sm" />
                    </div>
                  )}
                  
                  <div className="flex-1">
                    <div
                      className={`rounded-2xl p-4 max-w-3xl ${
                        msg.sender === "user"
                          ? "bg-blue-600 text-white ml-auto rounded-tr-lg"
                          : "bg-slate-700 text-slate-100 rounded-tl-lg"
                      }`}
                    >
                      <p className="leading-relaxed">
                        {msg.content}
                      </p>
                    </div>
                    <p className={`text-xs text-slate-500 mt-2 ${
                      msg.sender === "user" ? "mr-4 text-right" : "ml-4"
                    }`}>
                      {new Date(msg.timestamp).toLocaleTimeString("pt-BR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </p>
                  </div>

                  {msg.sender === "user" && (
                    <div className="w-8 h-8 bg-gradient-to-br from-emerald-400 to-emerald-600 rounded-full flex items-center justify-center flex-shrink-0 mt-1">
                      <User className="text-white text-sm" />
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        </ScrollArea>

        {/* Chat Input Area */}
        <div className="border-t border-slate-700 p-4 bg-slate-800/30 backdrop-filter backdrop-blur-lg">
          <div className="max-w-4xl mx-auto">
            {/* Voice Recording Indicator */}
            {isRecording && (
              <div className="flex items-center justify-center space-x-2 px-3 py-2 bg-amber-500/20 rounded-lg border border-amber-500/30 mb-4">
                <div className="flex space-x-1">
                  {[...Array(5)].map((_, i) => (
                    <div
                      key={i}
                      className="w-1 h-4 bg-amber-500 rounded-full animate-pulse"
                      style={{ animationDelay: `${i * 0.1}s` }}
                    />
                  ))}
                </div>
                <span className="text-amber-400 text-sm font-medium">Gravando...</span>
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex items-end space-x-4">
              {/* Text Input */}
              <div className="flex-1 relative">
                <Textarea
                  ref={textareaRef}
                  placeholder="Digite sua mensagem ou use o microfone..."
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  onKeyDown={handleKeyDown}
                  disabled={!isConnected}
                  className="w-full p-4 pr-12 rounded-2xl resize-none bg-slate-700 border-slate-600 text-white placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 transition-all min-h-[56px] max-h-[200px]"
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
              {speechSupported && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  onClick={handleVoiceToggle}
                  disabled={!isConnected}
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
                disabled={!message.trim() || !isConnected}
                className="p-3 bg-gradient-to-r from-blue-500 to-purple-600 hover:from-blue-600 hover:to-purple-700 disabled:from-slate-600 disabled:to-slate-600 rounded-xl transition-all transform hover:scale-105 disabled:hover:scale-100"
              >
                <Send className="h-4 w-4 text-white" />
              </Button>
            </form>

            <p className="text-center text-xs text-slate-500 mt-3">
              🛡️ Chat simples com reconhecimento de voz
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}