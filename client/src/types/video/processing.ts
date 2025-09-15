export type VideoProcessingStatus = 
  | 'idle'
  | 'uploading'
  | 'processing'
  | 'paused'
  | 'stopped'
  | 'completed'
  | 'error'
  | 'exporting';

export type ProcessingJobType = 
  | 'speech_to_text'
  | 'translation'
  | 'text_to_speech'
  | 'emotion_analysis'
  | 'video_synthesis'
  | 'audio_extraction'
  | 'voice_cloning'
  | 'quality_enhancement';

export type ProcessingJobStatus = 
  | 'pending'
  | 'processing'
  | 'completed'
  | 'failed'
  | 'cancelled';

export interface ProcessingJob {
  id: string;
  projectId: string;
  type: ProcessingJobType;
  status: ProcessingJobStatus;
  progress: number;
  startedAt?: Date;
  completedAt?: Date;
  errorMessage?: string;
  result?: any;
  metadata?: {
    inputUrl?: string;
    outputUrl?: string;
    duration?: number;
    quality?: string;
    language?: string;
  };
}

export interface VideoUploadOptions {
  quality?: 'low' | 'medium' | 'high' | 'ultra';
  compressionLevel?: number; // 0-10
  preserveOriginalFormat?: boolean;
  extractAudio?: boolean;
  generateThumbnails?: boolean;
  thumbnailCount?: number;
}

export interface VideoProcessingOptions {
  sourceLanguage: string;
  targetLanguage: string;
  emotionPreservation?: boolean;
  voiceCloning?: boolean;
  qualityEnhancement?: boolean;
  backgroundNoiseReduction?: boolean;
  audioNormalization?: boolean;
  preserveOriginalTiming?: boolean;
  customVoiceSettings?: {
    pitch?: number;
    speed?: number;
    energy?: number;
  };
}

export interface VideoExportOptions {
  format: 'mp4' | 'mov' | 'avi' | 'webm';
  quality: '720p' | '1080p' | '4k';
  bitrate?: number;
  frameRate?: number;
  audioQuality?: 'low' | 'medium' | 'high' | 'lossless';
  includeSubtitles?: boolean;
  subtitleFormat?: 'srt' | 'vtt' | 'ass';
  watermark?: {
    enabled: boolean;
    text?: string;
    position?: 'top-left' | 'top-right' | 'bottom-left' | 'bottom-right' | 'center';
    opacity?: number;
  };
}

export interface ProcessingStep {
  id: string;
  label: string;
  description: string;
  weight: number; // Percentage of total progress
  estimatedDuration?: number; // in seconds
  dependencies?: string[]; // IDs of steps that must complete first
  isOptional?: boolean;
}

export interface ProcessingPipeline {
  id: string;
  projectId: string;
  steps: ProcessingStep[];
  currentStepId?: string;
  overallProgress: number;
  status: VideoProcessingStatus;
  startedAt?: Date;
  estimatedCompletionTime?: Date;
  actualCompletionTime?: Date;
  errors?: string[];
  warnings?: string[];
}

export interface VideoMetadata {
  duration: number;
  width: number;
  height: number;
  frameRate: number;
  bitrate: number;
  format: string;
  audioChannels: number;
  audioSampleRate: number;
  audioCodec: string;
  videoCodec: string;
  fileSize: number;
  thumbnails?: string[];
}

export interface AudioSegmentTiming {
  startTime: number; // in seconds
  endTime: number;
  duration: number;
  wordTimings?: Array<{
    word: string;
    startTime: number;
    endTime: number;
    confidence: number;
  }>;
}

export interface ProcessingProgress {
  currentStep: ProcessingStep;
  stepProgress: number; // 0-100 for current step
  overallProgress: number; // 0-100 for entire pipeline
  remainingSteps: ProcessingStep[];
  completedSteps: ProcessingStep[];
  estimatedTimeRemaining?: number; // in seconds
  processingSpeed?: number; // seconds of video per second of real time
}

export interface ProcessingError {
  code: string;
  message: string;
  step?: string;
  timestamp: Date;
  recoverable: boolean;
  suggestions?: string[];
  technicalDetails?: any;
}

export interface QualityMetrics {
  videoQuality: {
    resolution: string;
    bitrate: number;
    compression: number;
    sharpness: number; // 0-1
    colorAccuracy: number; // 0-1
  };
  audioQuality: {
    bitrate: number;
    sampleRate: number;
    dynamicRange: number;
    noiseLevel: number; // dB
    clarity: number; // 0-1
  };
  synchronization: {
    lipSyncAccuracy: number; // 0-1
    audioVideoDelay: number; // in milliseconds
    emotionAlignment: number; // 0-1
  };
  overallScore: number; // 0-100
}

export interface ProcessingStatistics {
  totalProcessingTime: number; // in seconds
  averageProcessingSpeed: number; // multiplier of real-time
  resourceUsage: {
    cpu: number; // percentage
    memory: number; // in MB
    gpu?: number; // percentage
    storage: number; // in MB
  };
  qualityMetrics: QualityMetrics;
  costEstimate?: {
    processing: number;
    storage: number;
    bandwidth: number;
    total: number;
    currency: string;
  };
}
