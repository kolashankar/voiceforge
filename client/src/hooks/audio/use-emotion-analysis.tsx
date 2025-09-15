import { useState, useCallback, useRef } from "react";
import { useMutation, useQuery } from "@tanstack/react-query";
import { useToast } from "@/hooks/use-toast";
import { apiRequest } from "@/lib/queryClient";
import type { 
  EmotionAnalysisResult, 
  EmotionType, 
  EmotionConfidence,
  AudioFeatures 
} from "@/types/audio/emotion";

interface UseEmotionAnalysisOptions {
  projectId?: string;
  segmentId?: string;
  realTimeAnalysis?: boolean;
  onEmotionDetected?: (emotion: EmotionAnalysisResult) => void;
  onAnalysisComplete?: (results: EmotionAnalysisResult[]) => void;
  onError?: (error: Error) => void;
}

export function useEmotionAnalysis(options: UseEmotionAnalysisOptions = {}) {
  const { 
    projectId, 
    segmentId, 
    realTimeAnalysis = false,
    onEmotionDetected, 
    onAnalysisComplete, 
    onError 
  } = options;
  
  const { toast } = useToast();
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [analysisProgress, setAnalysisProgress] = useState(0);
  const [currentEmotion, setCurrentEmotion] = useState<EmotionAnalysisResult | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyzerRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  // Query for existing emotion analysis results
  const { data: emotionResults, isLoading } = useQuery({
    queryKey: ['/api/projects', projectId, 'emotions'],
    enabled: !!projectId,
  });

  // Analyze audio file mutation
  const analyzeAudioMutation = useMutation({
    mutationFn: async ({ audioUrl, options }: { 
      audioUrl: string; 
      options?: { 
        preserveOriginalEmotion?: boolean;
        emotionIntensity?: number;
        analysisGranularity?: 'low' | 'medium' | 'high';
      }
    }) => {
      const response = await apiRequest("POST", "/api/audio/analyze-emotion", {
        audioUrl,
        projectId,
        segmentId,
        ...options,
      });
      return response.json();
    },
    onMutate: () => {
      setIsAnalyzing(true);
      setAnalysisProgress(0);
    },
    onSuccess: (data) => {
      setIsAnalyzing(false);
      setAnalysisProgress(100);
      
      if (data.results) {
        onAnalysisComplete?.(data.results);
        
        // Set the primary emotion as current
        const primaryEmotion = data.results.find((r: EmotionAnalysisResult) => r.isPrimary) || data.results[0];
        if (primaryEmotion) {
          setCurrentEmotion(primaryEmotion);
          onEmotionDetected?.(primaryEmotion);
        }
      }
      
      toast({
        title: "Analysis Complete",
        description: `Detected ${data.results?.length || 0} emotion segments`,
      });
    },
    onError: (error: Error) => {
      setIsAnalyzing(false);
      setAnalysisProgress(0);
      onError?.(error);
      
      toast({
        title: "Analysis Failed",
        description: error.message,
        variant: "destructive",
      });
    },
  });

  // Real-time emotion detection from microphone
  const startRealTimeAnalysis = useCallback(async () => {
    if (!realTimeAnalysis) return;

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      audioContextRef.current = new AudioContext();
      analyzerRef.current = audioContextRef.current.createAnalyser();
      
      const source = audioContextRef.current.createMediaStreamSource(stream);
      source.connect(analyzerRef.current);
      
      analyzerRef.current.fftSize = 256;
      const bufferLength = analyzerRef.current.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      
      const analyzeFrame = () => {
        if (!analyzerRef.current) return;
        
        analyzerRef.current.getByteFrequencyData(dataArray);
        
        // Simple emotion detection based on audio features
        const averageFrequency = dataArray.reduce((sum, value) => sum + value, 0) / bufferLength;
        const maxFrequency = Math.max(...dataArray);
        const variance = dataArray.reduce((sum, value) => sum + Math.pow(value - averageFrequency, 2), 0) / bufferLength;
        
        const emotion = detectEmotionFromFeatures({
          averageFrequency,
          maxFrequency,
          variance,
          energy: averageFrequency / 255,
          pitch: maxFrequency / 255,
        });
        
        setCurrentEmotion(emotion);
        onEmotionDetected?.(emotion);
        
        animationFrameRef.current = requestAnimationFrame(analyzeFrame);
      };
      
      analyzeFrame();
      setIsAnalyzing(true);
      
    } catch (error) {
      console.error('Real-time analysis error:', error);
      onError?.(error instanceof Error ? error : new Error('Failed to start real-time analysis'));
    }
  }, [realTimeAnalysis, onEmotionDetected, onError]);

  // Stop real-time analysis
  const stopRealTimeAnalysis = useCallback(() => {
    if (animationFrameRef.current) {
      cancelAnimationFrame(animationFrameRef.current);
      animationFrameRef.current = null;
    }
    
    if (audioContextRef.current) {
      audioContextRef.current.close();
      audioContextRef.current = null;
    }
    
    analyzerRef.current = null;
    setIsAnalyzing(false);
    setCurrentEmotion(null);
  }, []);

  // Detect emotion from audio features
  const detectEmotionFromFeatures = useCallback((features: AudioFeatures): EmotionAnalysisResult => {
    const { averageFrequency, maxFrequency, variance, energy, pitch } = features;
    
    // Simple rule-based emotion detection
    // In production, this would use a trained ML model
    let emotionType: EmotionType = 'neutral';
    let confidence: EmotionConfidence = 0.5;
    let arousal = 0.5;
    let valence = 0.5;
    
    // High energy and pitch = excited/happy
    if (energy > 0.7 && pitch > 0.6) {
      emotionType = variance > 50 ? 'excited' : 'happy';
      confidence = 0.8;
      arousal = 0.8;
      valence = 0.8;
    }
    // Low energy = sad/calm
    else if (energy < 0.3) {
      emotionType = pitch < 0.4 ? 'sad' : 'neutral';
      confidence = 0.7;
      arousal = 0.2;
      valence = energy < 0.2 ? 0.3 : 0.5;
    }
    // High variance = angry/agitated
    else if (variance > 80 && energy > 0.6) {
      emotionType = 'angry';
      confidence = 0.75;
      arousal = 0.9;
      valence = 0.2;
    }
    // Medium levels = neutral
    else {
      emotionType = 'neutral';
      confidence = 0.6;
      arousal = 0.5;
      valence = 0.5;
    }
    
    return {
      emotion: emotionType,
      confidence,
      arousal,
      valence,
      timestamp: Date.now(),
      features: {
        pitch: pitch * 440, // Convert to Hz
        energy,
        intensity: Math.sqrt(arousal * valence),
        tone: pitch > 0.5 ? 'bright' : 'warm',
      },
      isPrimary: true,
    };
  }, []);

  // Get emotion color for visualization
  const getEmotionColor = useCallback((emotion: EmotionType): string => {
    const colors = {
      happy: 'hsl(158 64% 52%)',
      neutral: 'hsl(215 20% 65%)',
      sad: 'hsl(221 83% 53%)',
      excited: 'hsl(38 92% 50%)',
      angry: 'hsl(0 62% 50%)',
      surprised: 'hsl(280 100% 70%)',
      disgusted: 'hsl(120 100% 25%)',
      fearful: 'hsl(45 100% 50%)',
    };
    return colors[emotion] || colors.neutral;
  }, []);

  // Get emotion recommendations for voice selection
  const getVoiceRecommendations = useCallback((emotion: EmotionType) => {
    const recommendations = {
      happy: ['cheerful', 'bright', 'warm', 'friendly'],
      excited: ['energetic', 'enthusiastic', 'dynamic', 'vibrant'],
      sad: ['calm', 'gentle', 'soft', 'soothing'],
      angry: ['confident', 'strong', 'authoritative', 'powerful'],
      neutral: ['professional', 'clear', 'standard', 'balanced'],
      surprised: ['expressive', 'animated', 'lively', 'reactive'],
      disgusted: ['firm', 'decisive', 'clear', 'definitive'],
      fearful: ['gentle', 'reassuring', 'calm', 'supportive'],
    };
    return recommendations[emotion] || recommendations.neutral;
  }, []);

  // Cleanup on unmount
  React.useEffect(() => {
    return () => {
      stopRealTimeAnalysis();
    };
  }, [stopRealTimeAnalysis]);

  return {
    // State
    isAnalyzing,
    analysisProgress,
    currentEmotion,
    emotionResults: emotionResults?.results || [],
    isLoading,

    // Actions
    analyzeAudio: analyzeAudioMutation.mutateAsync,
    startRealTimeAnalysis,
    stopRealTimeAnalysis,

    // Utilities
    getEmotionColor,
    getVoiceRecommendations,
    detectEmotionFromFeatures,

    // Analysis state
    isAnalyzingFile: analyzeAudioMutation.isPending,
    canStartRealTime: !isAnalyzing && realTimeAnalysis,
    canStopRealTime: isAnalyzing && realTimeAnalysis,
  };
}
