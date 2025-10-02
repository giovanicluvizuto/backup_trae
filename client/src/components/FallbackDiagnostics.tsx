/**
 * Componente de Diagnóstico de Fallbacks
 * Visualiza status, métricas e histórico do sistema de fallbacks
 */

import React, { useState, useEffect } from 'react';
import { useFallbackSystem } from '../hooks/use-fallback-system';
import { Card, CardContent, CardHeader, CardTitle } from './ui/card';
import { Badge } from './ui/badge';
import { Button } from './ui/button';
import { Progress } from './ui/progress';
import { Tabs, TabsContent, TabsList, TabsTrigger } from './ui/tabs';
import { 
  AlertTriangle, 
  CheckCircle, 
  XCircle, 
  Activity, 
  Zap, 
  Settings,
  RefreshCw,
  Download,
  Info
} from 'lucide-react';

interface FallbackDiagnosticsProps {
  className?: string;
  showAdvanced?: boolean;
  autoRefresh?: boolean;
  refreshInterval?: number;
}

export function FallbackDiagnostics({ 
  className = '',
  showAdvanced = false,
  autoRefresh = true,
  refreshInterval = 5000
}: FallbackDiagnosticsProps) {
  const { state, actions } = useFallbackSystem({
    autoInitialize: true,
    enableMonitoring: true
  });

  const [report, setReport] = useState<any>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);

  /**
   * Atualiza relatório
   */
  const updateReport = async () => {
    setIsRefreshing(true);
    try {
      const newReport = actions.generateReport();
      setReport(newReport);
    } catch (error) {
      console.warn('Erro ao gerar relatório:', error);
    } finally {
      setIsRefreshing(false);
    }
  };

  /**
   * Testa todas as estratégias
   */
  const handleTestStrategies = async () => {
    setIsRefreshing(true);
    try {
      await actions.testAllStrategies();
      await updateReport();
    } finally {
      setIsRefreshing(false);
    }
  };

  /**
   * Exporta relatório
   */
  const handleExportReport = () => {
    if (!report) return;

    const dataStr = JSON.stringify(report, null, 2);
    const dataBlob = new Blob([dataStr], { type: 'application/json' });
    const url = URL.createObjectURL(dataBlob);
    
    const link = document.createElement('a');
    link.href = url;
    link.download = `fallback-report-${new Date().toISOString().split('T')[0]}.json`;
    link.click();
    
    URL.revokeObjectURL(url);
  };

  // Auto-refresh
  useEffect(() => {
    if (autoRefresh) {
      const interval = setInterval(updateReport, refreshInterval);
      return () => clearInterval(interval);
    }
  }, [autoRefresh, refreshInterval]);

  // Atualização inicial
  useEffect(() => {
    updateReport();
  }, [state.currentStrategy]);

  /**
   * Renderiza status da estratégia
   */
  const renderStrategyStatus = () => {
    if (!state.currentStrategy) {
      return (
        <div className="flex items-center gap-2 text-gray-500">
          <XCircle className="w-4 h-4" />
          <span>Nenhuma estratégia ativa</span>
        </div>
      );
    }

    const { strategy, degradationLevel } = state.currentStrategy;
    const qualityLevel = 1 - degradationLevel;
    
    return (
      <div className="space-y-3">
        <div className="flex items-center gap-2">
          <CheckCircle className="w-4 h-4 text-green-500" />
          <span className="font-medium">{strategy.name}</span>
          <Badge variant={degradationLevel > 0.5 ? 'destructive' : degradationLevel > 0.2 ? 'secondary' : 'default'}>
            {degradationLevel > 0.5 ? 'Alta Degradação' : degradationLevel > 0.2 ? 'Degradação Moderada' : 'Qualidade Boa'}
          </Badge>
        </div>
        
        <div className="space-y-2">
          <div className="flex justify-between text-sm">
            <span>Qualidade:</span>
            <span>{Math.round(qualityLevel * 100)}%</span>
          </div>
          <Progress value={qualityLevel * 100} className="h-2" />
        </div>
        
        <div className="text-sm text-gray-600">
          <p><strong>Descrição:</strong> {strategy.description}</p>
          {strategy.limitations.length > 0 && (
            <p><strong>Limitações:</strong> {strategy.limitations.join(', ')}</p>
          )}
        </div>
      </div>
    );
  };

  /**
   * Renderiza lista de estratégias disponíveis
   */
  const renderAvailableStrategies = () => {
    return (
      <div className="space-y-2">
        {state.availableStrategies.map((strategy) => {
          const isActive = state.currentStrategy?.strategy.id === strategy.id;
          const isAvailable = state.strategyTests[strategy.id] !== false;
          
          return (
            <div 
              key={strategy.id}
              className={`p-3 border rounded-lg ${isActive ? 'border-blue-500 bg-blue-50' : 'border-gray-200'}`}
            >
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  {isAvailable ? (
                    <CheckCircle className="w-4 h-4 text-green-500" />
                  ) : (
                    <XCircle className="w-4 h-4 text-red-500" />
                  )}
                  <span className="font-medium">{strategy.name}</span>
                  {isActive && <Badge>Ativa</Badge>}
                </div>
                
                <div className="flex items-center gap-2">
                  <Badge variant="outline">
                    Prioridade {strategy.priority}
                  </Badge>
                  {isAvailable && !isActive && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => actions.activateStrategy(strategy.id)}
                    >
                      Ativar
                    </Button>
                  )}
                </div>
              </div>
              
              <p className="text-sm text-gray-600 mt-1">{strategy.description}</p>
              
              {strategy.requirements.length > 0 && (
                <div className="mt-2">
                  <p className="text-xs text-gray-500">
                    <strong>Requisitos:</strong> {strategy.requirements.join(', ')}
                  </p>
                </div>
              )}
            </div>
          );
        })}
      </div>
    );
  };

  /**
   * Renderiza histórico de fallbacks
   */
  const renderFallbackHistory = () => {
    if (state.fallbackHistory.length === 0) {
      return (
        <div className="text-center text-gray-500 py-4">
          <Info className="w-8 h-8 mx-auto mb-2" />
          <p>Nenhum fallback registrado</p>
        </div>
      );
    }

    return (
      <div className="space-y-2">
        {state.fallbackHistory.slice(-10).reverse().map((result, index) => (
          <div key={index} className="p-3 border rounded-lg">
            <div className="flex items-center justify-between">
              <span className="font-medium">{result.strategy.name}</span>
              <Badge variant={result.degradationLevel > 0.5 ? 'destructive' : 'secondary'}>
                {Math.round((1 - result.degradationLevel) * 100)}% qualidade
              </Badge>
            </div>
            <p className="text-sm text-gray-600 mt-1">{result.reason}</p>
          </div>
        ))}
      </div>
    );
  };

  /**
   * Renderiza métricas avançadas
   */
  const renderAdvancedMetrics = () => {
    if (!report) return null;

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Uso de Estratégias</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              {Object.entries(report.strategyUsage || {}).map(([strategyId, count]) => (
                <div key={strategyId} className="flex justify-between">
                  <span className="text-sm">{strategyId}</span>
                  <span className="text-sm font-medium">{count as number}x</span>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-sm">Estatísticas</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="space-y-2">
              <div className="flex justify-between">
                <span className="text-sm">Total de Fallbacks:</span>
                <span className="text-sm font-medium">{report.totalFallbacks || 0}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm">Degradação Média:</span>
                <span className="text-sm font-medium">
                  {Math.round((report.averageDegradation || 0) * 100)}%
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-sm">Estratégia Mais Usada:</span>
                <span className="text-sm font-medium">{report.mostUsedStrategy || 'N/A'}</span>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>
    );
  };

  return (
    <div className={`space-y-4 ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold flex items-center gap-2">
          <Activity className="w-5 h-5" />
          Diagnóstico de Fallbacks
        </h2>
        
        <div className="flex items-center gap-2">
          <Button
            size="sm"
            variant="outline"
            onClick={handleTestStrategies}
            disabled={isRefreshing}
          >
            <RefreshCw className={`w-4 h-4 mr-1 ${isRefreshing ? 'animate-spin' : ''}`} />
            Testar
          </Button>
          
          {report && (
            <Button
              size="sm"
              variant="outline"
              onClick={handleExportReport}
            >
              <Download className="w-4 h-4 mr-1" />
              Exportar
            </Button>
          )}
        </div>
      </div>

      {/* Status Geral */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm flex items-center gap-2">
            <Zap className="w-4 h-4" />
            Status Atual
          </CardTitle>
        </CardHeader>
        <CardContent>
          {state.lastError ? (
            <div className="flex items-center gap-2 text-red-600">
              <AlertTriangle className="w-4 h-4" />
              <span>Erro: {state.lastError.message}</span>
            </div>
          ) : (
            renderStrategyStatus()
          )}
        </CardContent>
      </Card>

      {/* Tabs */}
      <Tabs defaultValue="strategies" className="w-full">
        <TabsList className="grid w-full grid-cols-3">
          <TabsTrigger value="strategies">Estratégias</TabsTrigger>
          <TabsTrigger value="history">Histórico</TabsTrigger>
          {showAdvanced && <TabsTrigger value="metrics">Métricas</TabsTrigger>}
        </TabsList>

        <TabsContent value="strategies" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Estratégias Disponíveis</CardTitle>
            </CardHeader>
            <CardContent>
              {renderAvailableStrategies()}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="history" className="space-y-4">
          <Card>
            <CardHeader>
              <CardTitle className="text-sm">Histórico de Fallbacks</CardTitle>
            </CardHeader>
            <CardContent>
              {renderFallbackHistory()}
            </CardContent>
          </Card>
        </TabsContent>

        {showAdvanced && (
          <TabsContent value="metrics" className="space-y-4">
            {renderAdvancedMetrics()}
          </TabsContent>
        )}
      </Tabs>
    </div>
  );
}