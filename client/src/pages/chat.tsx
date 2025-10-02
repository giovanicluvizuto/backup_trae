import { useState, useEffect } from "react";
import { useParams } from "wouter";
import { useQuery } from "@tanstack/react-query";
import ChatSidebar from "@/components/chat-sidebar";
import ChatArea from "@/components/chat-area";
import { useWebSocket } from "@/hooks/use-websocket";

export default function ChatPage() {
  const params = useParams();
  const [currentChatId, setCurrentChatId] = useState<number | null>(
    params.id ? parseInt(params.id) : null
  );

  const { data: user } = useQuery({
    queryKey: ["/api/user"],
  });

  const { data: chats = [] } = useQuery({
    queryKey: ["/api/chats"],
  });

  const { sendMessage, messages, isConnected } = useWebSocket(currentChatId);

  useEffect(() => {
    if (params.id) {
      setCurrentChatId(parseInt(params.id));
    }
  }, [params.id]);

  const handleNewChat = async () => {
    try {
      const response = await fetch("/api/chats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: "Nova Conversa" }),
      });
      const newChat = await response.json();
      setCurrentChatId(newChat.id);
    } catch (error) {
      console.error("Failed to create new chat:", error);
    }
  };

  return (
    <div className="flex h-screen bg-slate-900 text-slate-50">
      <ChatSidebar
        user={user}
        chats={chats}
        currentChatId={currentChatId}
        onChatSelect={setCurrentChatId}
        onNewChat={handleNewChat}
      />
      <ChatArea
        currentChatId={currentChatId}
        messages={messages}
        onSendMessage={sendMessage}
        isConnected={isConnected}
      />
    </div>
  );
}
