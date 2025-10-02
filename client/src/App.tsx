import React from 'react';
import { Switch, Route } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { I18nProvider } from "@/lib/i18n";
import NotFound from "@/pages/not-found";
import JesusRealtimePage from "@/pages/jesus-realtime";
import JesusHybridPage from "@/pages/jesus-hybrid";
import AdminPage from "@/pages/admin";
import TestMicPage from "@/pages/test-mic";

function Router() {
  return (
    <Switch>
      {/* Jesus AI Realtime - Nova implementação com OpenAI Realtime API */}
      <Route path="/" component={JesusRealtimePage} />
      <Route path="/jesus" component={JesusRealtimePage} />
      {/* Jesus AI Hybrid - Sistema híbrido seguro para Android (custo zero) */}
      <Route path="/jesus-hybrid" component={JesusHybridPage} />
      {/* Test Page - Para testar o microfone */}
      <Route path="/test-mic" component={TestMicPage} />
      {/* Admin Panel - Multiple routes for convenience */}
      <Route path="/admin" component={AdminPage} />
      <Route path="/adm" component={AdminPage} />
      {/* Fallback to 404 */}
      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <I18nProvider defaultLanguage="pt-BR">
        <TooltipProvider>
          <Toaster />
          <Router />
        </TooltipProvider>
      </I18nProvider>
    </QueryClientProvider>
  );
}

export default App;
