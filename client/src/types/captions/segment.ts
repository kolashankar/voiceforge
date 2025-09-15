import type { EmotionType, EmotionConfidence } from "@/types/audio/emotion";

export interface CaptionSegmentTiming {
  startTime: number; // in seconds
  endTime: number; // in seconds
  duration: number; // calculated: endTime - startTime
}

export interface CaptionSegmentText {
  originalText: string;
  translatedText?: string;
  normalizedText?: string; // cleaned for TTS
  phoneticText?: string; // IPA or language-specific phonetics
  confidence?: number; // 0.0 to 1.0 for speech recognition confidence
}

export interface CaptionSegmentEmotion {
  emotionType: EmotionType;
  emotionConfidence: EmotionConfidence;
  arousal?: number; // 0.0 to 1.0
  valence?: number; // 0.0 to 1.0
  intensity?: number; // 0.0 to 1.0
}

export interface VoiceSettings {
  voiceId: string;
  voiceName: string;
  pitch: number; // 0.5 to 2.0, 1.0 = normal
  speed: number; // 0.5 to 2.0, 1.0 = normal
  energy: number; // 0 to 100
  volume?: number; // 0.0 to 1.0
  emphasis?: number; // 0.0 to 1.0
  breathiness?: number; // 0.0 to 1.0
  tone?: 'bright' | 'warm' | 'dark' | 'neutral';
}

export interface AudioSegmentData {
  originalAudioUrl?: string;
  synthesizedAudioUrl?: string;
  waveformData?: number[]; // amplitude values for visualization
  spectrogramData?: number[][]; // frequency analysis data
  pitchContour?: number[]; // pitch over time
  energyContour?: number[]; // energy over time
  duration?: number; // in seconds
  sampleRate?: number; // Hz
  format?: string; // 'mp3', 'wav', etc.
}

export interface CaptionSegmentMetadata {
  speakerId?: string; // for speaker diarization
  speakerName?: string;
  speakerGender?: 'male' | 'female' | 'other';
  language?: string; // detected or specified language code
  dialect?: string; // regional variant
  backgroundNoiseLevel?: number; // 0.0 to 1.0
  speechClarity?: number; // 0.0 to 1.0
  musicOverlapDetected?: boolean;
  soundEffectsDetected?: boolean;
}

export interface CaptionSegmentSyncData {
  isManuallyAdjusted?: boolean;
  originalTiming?: CaptionSegmentTiming;
  adjustmentReason?: string;
  syncConfidence?: number; // 0.0 to 1.0
  lipSyncAccuracy?: number; // 0.0 to 1.0 if video has faces
  wordTimings?: Array<{
    word: string;
    startTime: number;
    endTime: number;
    confidence: number;
  }>;
}

export interface CaptionSegmentQuality {
  overallScore: number; // 0 to 100
  transcriptionAccuracy?: number; // 0.0 to 1.0
  translationQuality?: number; // 0.0 to 1.0
  voiceSynthesisQuality?: number; // 0.0 to 1.0
  emotionPreservation?: number; // 0.0 to 1.0
  naturalness?: number; // 0.0 to 1.0
  intelligibility?: number; // 0.0 to 1.0
  culturalAdaptation?: number; // 0.0 to 1.0
}

export interface CaptionSegmentEdit {
  id: string;
  timestamp: Date;
  userId?: string;
  editType: 'text' | 'timing' | 'voice' | 'emotion' | 'delete' | 'split' | 'merge';
  previousValue?: any;
  newValue?: any;
  reason?: string;
  approved?: boolean;
  approvedBy?: string;
  approvedAt?: Date;
}

export interface CaptionSegmentValidation {
  isValid: boolean;
  errors: Array<{
    code: string;
    message: string;
    severity: 'error' | 'warning' | 'info';
    field?: string;
    suggestions?: string[];
  }>;
  warnings: Array<{
    code: string;
    message: string;
    field?: string;
    impact?: 'low' | 'medium' | 'high';
  }>;
}

export interface ProcessedCaptionSegment {
  id: string;
  projectId: string;
  timing: CaptionSegmentTiming;
  text: CaptionSegmentText;
  emotion?: CaptionSegmentEmotion;
  voice?: VoiceSettings;
  audio?: AudioSegmentData;
  metadata?: CaptionSegmentMetadata;
  sync?: CaptionSegmentSyncData;
  quality?: CaptionSegmentQuality;
  editHistory?: CaptionSegmentEdit[];
  validation?: CaptionSegmentValidation;
  isProcessed: boolean;
  isLocked?: boolean; // prevents editing during processing
  createdAt: Date;
  updatedAt: Date;
}

export interface CaptionSegmentGroup {
  id: string;
  projectId: string;
  name: string;
  description?: string;
  segments: ProcessedCaptionSegment[];
  groupType: 'scene' | 'speaker' | 'emotion' | 'custom';
  startTime: number;
  endTime: number;
  duration: number;
  dominantEmotion?: EmotionType;
  primarySpeaker?: string;
  averageQuality?: number;
  processingStatus: 'pending' | 'processing' | 'completed' | 'error';
}

export interface CaptionTimeline {
  projectId: string;
  duration: number; // total video duration in seconds
  segments: ProcessedCaptionSegment[];
  groups?: CaptionSegmentGroup[];
  metadata: {
    totalSegments: number;
    averageSegmentDuration: number;
    longestGap: number; // seconds of silence
    overlapCount: number; // number of overlapping segments
    speakerCount: number;
    languageDistribution: Record<string, number>;
    emotionDistribution: Record<EmotionType, number>;
  };
  qualityMetrics: {
    overallScore: number; // 0 to 100
    transcriptionAccuracy: number;
    translationQuality: number;
    emotionPreservation: number;
    temporalAlignment: number;
    consistency: number;
  };
  processingStatus: 'draft' | 'processing' | 'review' | 'approved' | 'published';
  lastModified: Date;
  version: number;
}

export interface CaptionExportOptions {
  format: 'srt' | 'vtt' | 'ass' | 'ttml' | 'dfxp' | 'json';
  includeEmotionMarkers?: boolean;
  includeTimestamps?: boolean;
  includeSpeakerLabels?: boolean;
  includeConfidenceScores?: boolean;
  includeOriginalText?: boolean;
  maxLineLength?: number;
  maxLinesPerSubtitle?: number;
  encoding?: 'utf-8' | 'utf-16' | 'ascii';
  lineEnding?: 'lf' | 'crlf' | 'cr';
}

export interface CaptionImportResult {
  successCount: number;
  errorCount: number;
  warningCount: number;
  importedSegments: ProcessedCaptionSegment[];
  errors: Array<{
    lineNumber?: number;
    segment?: Partial<ProcessedCaptionSegment>;
    error: string;
    suggestion?: string;
  }>;
  warnings: Array<{
    lineNumber?: number;
    segment?: Partial<ProcessedCaptionSegment>;
    warning: string;
    impact?: 'low' | 'medium' | 'high';
  }>;
  statistics: {
    totalDuration: number;
    averageSegmentLength: number;
    detectedLanguage?: string;
    estimatedProcessingTime: number; // seconds
  };
}
