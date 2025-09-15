import { useEffect, useState, useRef, useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";

interface WebSocketMessage {
  type: string;
  projectId?: string;
  data?: any;
  error?: string;
  timestamp?: number;
}

interface UseRealtimeUpdatesOptions {
  onMessage?: (message: WebSocketMessage) => void;
  onConnectionChange?: (status: 'connecting' | 'connected' | 'disconnected' | 'error') => void;
  reconnectAttempts?: number;
  reconnectDelay?: number;
}

export function useRealtimeUpdates(
  projectId?: string, 
  options: UseRealtimeUpdatesOptions = {}
) {
  const { 
    onMessage, 
    onConnectionChange, 
    reconnectAttempts = 5, 
    reconnectDelay = 3000 
  } = options;
  
  const { toast } = useToast();
  const queryClient = useQueryClient();
  
  const [connectionStatus, setConnectionStatus] = useState<'connecting' | 'connected' | 'disconnected' | 'error'>('disconnected');
  const [lastMessage, setLastMessage] = useState<WebSocketMessage | null>(null);
  const [reconnectCount, setReconnectCount] = useState(0);
  
  const wsRef = useRef<WebSocket | null>(null);
  const reconnectTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const isReconnectingRef = useRef(false);

  // Create WebSocket connection
  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      return;
    }

    try {
      setConnectionStatus('connecting');
      onConnectionChange?.('connecting');

      const protocol = window.location.protocol === "https:" ? "wss:" : "ws:";
      const wsUrl = `${protocol}//${window.location.host}/ws`;
      
      wsRef.current = new WebSocket(wsUrl);

      wsRef.current.onopen = () => {
        console.log('WebSocket connected');
        setConnectionStatus('connected');
        setReconnectCount(0);
        isReconnectingRef.current = false;
        onConnectionChange?.('connected');

        // Subscribe to project updates if projectId is provided
        if (projectId) {
          const subscribeMessage = {
            type: 'subscribe',
            projectId,
            timestamp: Date.now(),
          };
          wsRef.current?.send(JSON.stringify(subscribeMessage));
        }
      };

      wsRef.current.onmessage = (event) => {
        try {
          const message: WebSocketMessage = JSON.parse(event.data);
          setLastMessage(message);
          onMessage?.(message);

          // Handle specific message types
          handleWebSocketMessage(message);
        } catch (error) {
          console.error('Failed to parse WebSocket message:', error);
        }
      };

      wsRef.current.onclose = (event) => {
        console.log('WebSocket disconnected:', event.code, event.reason);
        setConnectionStatus('disconnected');
        onConnectionChange?.('disconnected');
        
        // Attempt reconnection if not manually closed
        if (event.code !== 1000 && reconnectCount < reconnectAttempts && !isReconnectingRef.current) {
          scheduleReconnect();
        }
      };

      wsRef.current.onerror = (error) => {
        console.error('WebSocket error:', error);
        setConnectionStatus('error');
        onConnectionChange?.('error');
      };

    } catch (error) {
      console.error('Failed to create WebSocket connection:', error);
      setConnectionStatus('error');
      onConnectionChange?.('error');
    }
  }, [projectId, onMessage, onConnectionChange, reconnectCount, reconnectAttempts]);

  // Schedule reconnection
  const scheduleReconnect = useCallback(() => {
    if (isReconnectingRef.current || reconnectCount >= reconnectAttempts) {
      return;
    }

    isReconnectingRef.current = true;
    setReconnectCount(prev => prev + 1);

    const delay = reconnectDelay * Math.pow(1.5, reconnectCount); // Exponential backoff
    
    toast({
      title: "Connection Lost",
      description: `Attempting to reconnect... (${reconnectCount + 1}/${reconnectAttempts})`,
    });

    reconnectTimeoutRef.current = setTimeout(() => {
      connect();
    }, delay);
  }, [reconnectCount, reconnectAttempts, reconnectDelay, connect, toast]);

  // Handle WebSocket messages
  const handleWebSocketMessage = useCallback((message: WebSocketMessage) => {
    switch (message.type) {
      case 'processing_update':
        if (message.projectId === projectId) {
          // Invalidate project queries to refresh data
          queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId] });
          queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId, 'captions'] });
          
          if (message.data?.status === 'completed') {
            toast({
              title: "Processing Complete",
              description: "Your video has been processed successfully!",
            });
          }
        }
        break;

      case 'caption_update':
        if (message.projectId === projectId) {
          queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId, 'captions'] });
        }
        break;

      case 'export_complete':
        if (message.projectId === projectId) {
          toast({
            title: "Export Complete",
            description: "Your video is ready for download!",
          });
          queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId] });
        }
        break;

      case 'error':
        if (message.projectId === projectId) {
          toast({
            title: "Processing Error",
            description: message.error || "An error occurred during processing",
            variant: "destructive",
          });
        }
        break;

      case 'voice_synthesis_complete':
        if (message.projectId === projectId) {
          queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId, 'captions'] });
          toast({
            title: "Voice Synthesis Complete",
            description: "New voice audio has been generated",
          });
        }
        break;

      case 'collaboration_update':
        // Handle real-time collaboration updates
        if (message.projectId === projectId) {
          queryClient.invalidateQueries({ queryKey: ['/api/projects', projectId] });
        }
        break;

      default:
        console.log('Unknown WebSocket message type:', message.type);
    }
  }, [projectId, queryClient, toast]);

  // Send message through WebSocket
  const sendMessage = useCallback((message: Omit<WebSocketMessage, 'timestamp'>) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      const messageWithTimestamp = {
        ...message,
        timestamp: Date.now(),
      };
      wsRef.current.send(JSON.stringify(messageWithTimestamp));
      return true;
    }
    return false;
  }, []);

  // Disconnect WebSocket
  const disconnect = useCallback(() => {
    if (reconnectTimeoutRef.current) {
      clearTimeout(reconnectTimeoutRef.current);
      reconnectTimeoutRef.current = null;
    }
    
    isReconnectingRef.current = false;
    
    if (wsRef.current) {
      wsRef.current.close(1000, 'Manual disconnect');
      wsRef.current = null;
    }
    
    setConnectionStatus('disconnected');
    onConnectionChange?.('disconnected');
  }, [onConnectionChange]);

  // Subscribe to specific events
  const subscribe = useCallback((eventType: string, additionalData?: any) => {
    return sendMessage({
      type: 'subscribe',
      data: { eventType, ...additionalData },
      projectId,
    });
  }, [sendMessage, projectId]);

  // Unsubscribe from events
  const unsubscribe = useCallback((eventType: string) => {
    return sendMessage({
      type: 'unsubscribe',
      data: { eventType },
      projectId,
    });
  }, [sendMessage, projectId]);

  // Effect to establish connection
  useEffect(() => {
    connect();

    return () => {
      disconnect();
    };
  }, [connect, disconnect]);

  // Effect to handle projectId changes
  useEffect(() => {
    if (projectId && wsRef.current?.readyState === WebSocket.OPEN) {
      sendMessage({
        type: 'subscribe',
        projectId,
        data: { events: ['processing_update', 'caption_update', 'export_complete'] },
      });
    }
  }, [projectId, sendMessage]);

  return {
    // Connection state
    connectionStatus,
    isConnected: connectionStatus === 'connected',
    isConnecting: connectionStatus === 'connecting',
    isDisconnected: connectionStatus === 'disconnected',
    hasError: connectionStatus === 'error',
    
    // Message data
    lastMessage,
    
    // Connection info
    reconnectCount,
    maxReconnectAttempts: reconnectAttempts,
    
    // Actions
    connect,
    disconnect,
    sendMessage,
    subscribe,
    unsubscribe,
    
    // Manual reconnection
    forceReconnect: () => {
      disconnect();
      setTimeout(connect, 1000);
    },
  };
}

// Hook for listening to specific project events
export function useProjectUpdates(projectId: string) {
  const [processingStatus, setProcessingStatus] = useState<string>('');
  const [progress, setProgress] = useState(0);
  const [lastUpdate, setLastUpdate] = useState<Date | null>(null);

  const { connectionStatus, lastMessage } = useRealtimeUpdates(projectId, {
    onMessage: (message) => {
      if (message.projectId === projectId) {
        setLastUpdate(new Date());
        
        if (message.type === 'processing_update' && message.data) {
          setProcessingStatus(message.data.status || '');
          setProgress(message.data.progress || 0);
        }
      }
    },
  });

  return {
    connectionStatus,
    processingStatus,
    progress,
    lastUpdate,
    lastMessage,
  };
}
