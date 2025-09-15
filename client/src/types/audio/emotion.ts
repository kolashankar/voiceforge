export type EmotionType = 
  | 'happy'
  | 'sad'
  | 'angry'
  | 'excited'
  | 'neutral'
  | 'surprised'
  | 'disgusted'
  | 'fearful'
  | 'calm'
  | 'contempt'
  | 'pride'
  | 'shame'
  | 'guilt'
  | 'love'
  | 'compassion';

export type EmotionIntensity = 'very_low' | 'low' | 'medium' | 'high' | 'very_high';

export type EmotionConfidence = number; // 0.0 to 1.0

export interface EmotionFeatures {
  pitch: number; // in Hz
  energy: number; // 0.0 to 1.0
  intensity: number; // 0.0 to 1.0
  tone: 'bright' | 'warm' | 'dark' | 'neutral';
  tempo?: number; // words per minute
  volume?: number; // dB level
  harmonicity?: number; // 0.0 to 1.0
  spectralCentroid?: number; // Hz
  mfcc?: number[]; // Mel-frequency cepstral coefficients
}

export interface EmotionAnalysisResult {
  emotion: EmotionType;
  confidence: EmotionConfidence;
  intensity?: EmotionIntensity;
  arousal: number; // 0.0 to 1.0 (calm to excited)
  valence: number; // 0.0 to 1.0 (negative to positive)
  timestamp: number; // milliseconds from start
  duration?: number; // milliseconds
  features: EmotionFeatures;
  isPrimary: boolean; // true if this is the dominant emotion
  secondaryEmotions?: Array<{
    emotion: EmotionType;
    confidence: EmotionConfidence;
  }>;
  contextualFactors?: {
    speechRate?: number;
    pauseDuration?: number;
    breathingPattern?: 'normal' | 'shallow' | 'deep' | 'irregular';
    voiceQuality?: 'clear' | 'breathy' | 'harsh' | 'strained' | 'relaxed';
  };
}

export interface AudioFeatures {
  averageFrequency: number;
  maxFrequency: number;
  variance: number;
  energy: number;
  pitch: number;
  spectralRolloff?: number;
  zeroCrossingRate?: number;
  chromaFeatures?: number[];
  tonnetz?: number[];
  tempogram?: number[];
}

export interface EmotionMapping {
  sourceEmotion: EmotionType;
  targetEmotion: EmotionType;
  preservationLevel: number; // 0.0 to 1.0
  adaptationRules: {
    pitchAdjustment: number; // multiplier
    speedAdjustment: number; // multiplier
    energyAdjustment: number; // multiplier
    toneShift?: 'brighter' | 'warmer' | 'darker' | 'none';
  };
  voiceCharacteristics: {
    breathiness?: number; // 0.0 to 1.0
    roughness?: number; // 0.0 to 1.0
    tenseness?: number; // 0.0 to 1.0
    resonance?: number; // 0.0 to 1.0
  };
}

export interface EmotionPreservationSettings {
  preserveOriginalEmotion: boolean;
  emotionIntensityMultiplier: number; // 0.5 to 2.0
  allowEmotionBlending: boolean;
  crossFadeDuration: number; // milliseconds
  minimumEmotionDuration: number; // milliseconds
  emotionSmoothingFactor: number; // 0.0 to 1.0
  adaptToTargetLanguage: boolean;
  culturalEmotionMapping?: Record<string, EmotionType>;
}

export interface RealTimeEmotionData {
  currentEmotion: EmotionAnalysisResult;
  emotionHistory: EmotionAnalysisResult[];
  averageEmotion: {
    dominantEmotion: EmotionType;
    averageArousal: number;
    averageValence: number;
    emotionStability: number; // 0.0 to 1.0
  };
  emotionTransitions: Array<{
    fromEmotion: EmotionType;
    toEmotion: EmotionType;
    timestamp: number;
    transitionSmoothness: number; // 0.0 to 1.0
  }>;
}

export interface EmotionAnalysisConfig {
  analysisGranularity: 'low' | 'medium' | 'high'; // affects frequency of analysis
  emotionSensitivity: number; // 0.0 to 1.0
  noiseThreshold: number; // minimum energy level to analyze
  windowSize: number; // milliseconds for analysis windows
  overlapRatio: number; // 0.0 to 1.0
  enableRealTimeAnalysis: boolean;
  enableEmotionPrediction: boolean; // predict future emotions
  predictionHorizon?: number; // milliseconds to predict ahead
  customEmotionLabels?: Record<string, EmotionType>;
  culturalContext?: string; // ISO country code for cultural emotion interpretation
}

export interface EmotionVisualizationData {
  emotionTimeline: Array<{
    timestamp: number;
    emotion: EmotionType;
    confidence: number;
    intensity: number;
  }>;
  emotionDistribution: Record<EmotionType, number>; // percentage of time spent in each emotion
  emotionClusters: Array<{
    startTime: number;
    endTime: number;
    dominantEmotion: EmotionType;
    averageIntensity: number;
    emotionStability: number;
  }>;
  arousalValencePlot: Array<{
    timestamp: number;
    arousal: number;
    valence: number;
    emotion: EmotionType;
  }>;
}

export interface VoiceEmotionCompatibility {
  voiceId: string;
  voiceName: string;
  emotionSupport: Record<EmotionType, {
    naturalness: number; // 0.0 to 1.0
    expressiveness: number; // 0.0 to 1.0
    believability: number; // 0.0 to 1.0
    recommendedIntensity: EmotionIntensity;
  }>;
  overallCompatibility: number; // 0.0 to 1.0
  recommendedForEmotions: EmotionType[];
  limitations?: string[];
}

export interface EmotionTransferResult {
  originalEmotion: EmotionAnalysisResult;
  transferredEmotion: EmotionAnalysisResult;
  preservationAccuracy: number; // 0.0 to 1.0
  naturalness: number; // 0.0 to 1.0
  culturalAdaptation?: {
    originalCulture: string;
    targetCulture: string;
    adaptationScore: number; // 0.0 to 1.0
  };
  qualityMetrics: {
    emotionalConsistency: number; // 0.0 to 1.0
    temporalStability: number; // 0.0 to 1.0
    intensityPreservation: number; // 0.0 to 1.0
    transitionSmoothness: number; // 0.0 to 1.0
  };
}
