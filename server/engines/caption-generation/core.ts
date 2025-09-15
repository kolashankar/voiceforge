import { storage } from "../../storage";
import { SpeechToTextProcessor } from "../../services/google/cloud/speech/text/processor";
import { TranslationService } from "../../services/google/cloud/translation/service";
import { EmotionDetector } from "../../services/audio/analysis/emotion/detector";
import { voiceManagementEngine } from "../voice-management/core";
import type { CaptionSegment, InsertCaptionSegment, EmotionAnalytics } from "@shared/schema";

export interface CaptionTimestamp {
  start: number;
  end: number;
  confidence: number;
}

export interface CaptionWord {
  word: string;
  timestamp: CaptionTimestamp;
  confidence: number;
  speaker?: string;
}

export interface CaptionPhrase {
  text: string;
  words: CaptionWord[];
  timestamp: CaptionTimestamp;
  emotion: string;
  emotionConfidence: number;
  speakerChange: boolean;
}

export interface TranscriptionResult {
  segments: CaptionPhrase[];
  language: string;
  confidence: number;
  duration: number;
  speakerCount: number;
}

export interface CaptionSyncSettings {
  maxSegmentLength: number; // seconds
  minSegmentLength: number; // seconds
  readingSpeed: number; // words per minute
  emotionSensitivity: number; // 0.0 to 1.0
  speakerDetection: boolean;
  punctuationOptimization: boolean;
}

export class CaptionGenerationEngine {
  private speechProcessor: SpeechToTextProcessor;
  private translationService: TranslationService;
  private emotionDetector: EmotionDetector;
  
  private readonly defaultSyncSettings: CaptionSyncSettings = {
    maxSegmentLength: 6.0,
    minSegmentLength: 1.5,
    readingSpeed: 180,
    emotionSensitivity: 0.7,
    speakerDetection: true,
    punctuationOptimization: true
  };

  constructor() {
    this.speechProcessor = new SpeechToTextProcessor();
    this.translationService = new TranslationService();
    this.emotionDetector = new EmotionDetector();
  }

  async generateCaptions(
    audioUrl: string,
    projectId: string,
    sourceLanguage: string,
    targetLanguage?: string,
    settings: Partial<CaptionSyncSettings> = {}
  ): Promise<{
    segments: CaptionSegment[];
    transcriptionResult: TranscriptionResult;
    emotionAnalytics: EmotionAnalytics[];
  }> {
    const syncSettings = { ...this.defaultSyncSettings, ...settings };
    
    // Step 1: Convert speech to text with advanced features
    const transcriptionResult = await this.performAdvancedTranscription(
      audioUrl,
      sourceLanguage,
      syncSettings
    );

    // Step 2: Analyze emotions for each segment
    const emotionAnalytics = await this.analyzeSegmentEmotions(
      audioUrl,
      transcriptionResult.segments,
      projectId
    );

    // Step 3: Optimize segment timing and structure
    const optimizedSegments = await this.optimizeSegmentTiming(
      transcriptionResult.segments,
      syncSettings
    );

    // Step 4: Create caption segments with voice recommendations
    const captionSegments = await this.createCaptionSegments(
      optimizedSegments,
      emotionAnalytics,
      projectId,
      targetLanguage
    );

    return {
      segments: captionSegments,
      transcriptionResult,
      emotionAnalytics
    };
  }

  private async performAdvancedTranscription(
    audioUrl: string,
    language: string,
    settings: CaptionSyncSettings
  ): Promise<TranscriptionResult> {
    // Enhanced transcription with speaker diarization and emotion detection
    const transcriptionConfig = {
      enableSpeakerDiarization: settings.speakerDetection,
      enableAutomaticPunctuation: settings.punctuationOptimization,
      enableWordTimeOffsets: true,
      enableWordConfidence: true,
      model: 'latest_long',
      useEnhanced: true
    };

    const result = await this.speechProcessor.processAudioAdvanced(audioUrl, transcriptionConfig);
    
    // Group words into phrases based on natural speech patterns
    const phrases = this.groupWordsIntoPhrases(result.words, settings);
    
    // Detect speaker changes
    const phrasesWithSpeakers = settings.speakerDetection 
      ? this.detectSpeakerChanges(phrases, result.speakerLabels)
      : phrases;

    return {
      segments: phrasesWithSpeakers,
      language: result.detectedLanguage || language,
      confidence: result.overallConfidence,
      duration: result.audioDuration,
      speakerCount: result.speakerCount || 1
    };
  }

  private groupWordsIntoPhrases(words: CaptionWord[], settings: CaptionSyncSettings): CaptionPhrase[] {
    const phrases: CaptionPhrase[] = [];
    let currentPhrase: CaptionWord[] = [];
    let phraseStartTime = 0;
    
    for (let i = 0; i < words.length; i++) {
      const word = words[i];
      
      if (currentPhrase.length === 0) {
        phraseStartTime = word.timestamp.start;
      }
      
      currentPhrase.push(word);
      
      const phraseLength = word.timestamp.end - phraseStartTime;
      const wordCount = currentPhrase.length;
      const estimatedReadingTime = (wordCount / settings.readingSpeed) * 60;
      
      // Determine if we should end this phrase
      const shouldEndPhrase = 
        phraseLength >= settings.maxSegmentLength ||
        estimatedReadingTime >= settings.maxSegmentLength ||
        this.isPunctuationBreak(word.word) ||
        (i < words.length - 1 && this.isNaturalBreak(word, words[i + 1]));
      
      if (shouldEndPhrase && phraseLength >= settings.minSegmentLength) {
        phrases.push({
          text: currentPhrase.map(w => w.word).join(' '),
          words: [...currentPhrase],
          timestamp: {
            start: phraseStartTime,
            end: word.timestamp.end,
            confidence: this.calculatePhraseConfidence(currentPhrase)
          },
          emotion: 'neutral', // Will be updated later
          emotionConfidence: 0.5,
          speakerChange: false
        });
        
        currentPhrase = [];
      }
    }
    
    // Handle remaining words
    if (currentPhrase.length > 0) {
      const lastWord = currentPhrase[currentPhrase.length - 1];
      phrases.push({
        text: currentPhrase.map(w => w.word).join(' '),
        words: [...currentPhrase],
        timestamp: {
          start: phraseStartTime,
          end: lastWord.timestamp.end,
          confidence: this.calculatePhraseConfidence(currentPhrase)
        },
        emotion: 'neutral',
        emotionConfidence: 0.5,
        speakerChange: false
      });
    }
    
    return phrases;
  }

  private isPunctuationBreak(word: string): boolean {
    return /[.!?;:]$/.test(word.trim());
  }

  private isNaturalBreak(currentWord: CaptionWord, nextWord: CaptionWord): boolean {
    const timeBetween = nextWord.timestamp.start - currentWord.timestamp.end;
    return timeBetween > 0.8; // Natural pause longer than 800ms
  }

  private calculatePhraseConfidence(words: CaptionWord[]): number {
    if (words.length === 0) return 0;
    const total = words.reduce((sum, word) => sum + word.confidence, 0);
    return total / words.length;
  }

  private detectSpeakerChanges(phrases: CaptionPhrase[], speakerLabels: any[]): CaptionPhrase[] {
    let currentSpeaker = null;
    
    return phrases.map(phrase => {
      // Find the most common speaker in this phrase timeframe
      const relevantLabels = speakerLabels.filter(label => 
        label.startTime <= phrase.timestamp.end && label.endTime >= phrase.timestamp.start
      );
      
      const speakerCounts = relevantLabels.reduce((counts, label) => {
        counts[label.speaker] = (counts[label.speaker] || 0) + 1;
        return counts;
      }, {});
      
      const dominantSpeaker = Object.entries(speakerCounts)
        .sort(([,a], [,b]) => (b as number) - (a as number))[0]?.[0];
      
      const speakerChange = currentSpeaker !== null && currentSpeaker !== dominantSpeaker;
      currentSpeaker = dominantSpeaker;
      
      return {
        ...phrase,
        speakerChange
      };
    });
  }

  private async analyzeSegmentEmotions(
    audioUrl: string,
    segments: CaptionPhrase[],
    projectId: string
  ): Promise<EmotionAnalytics[]> {
    const emotionAnalytics: EmotionAnalytics[] = [];
    
    for (const segment of segments) {
      // Extract audio segment for emotion analysis
      const segmentAudioUrl = await this.extractAudioSegment(
        audioUrl,
        segment.timestamp.start,
        segment.timestamp.end
      );
      
      // Analyze emotion
      const emotionData = await this.emotionDetector.analyzeEmotion(segmentAudioUrl);
      
      // Get voice compatibility recommendations
      const voiceCompatibility = await voiceManagementEngine.analyzeVoiceCompatibility(
        segment.text,
        emotionData.primaryEmotion
      );
      
      const analytics = await storage.createEmotionAnalytics({
        projectId,
        captionSegmentId: null, // Will be updated after segments are created
        detectedEmotions: emotionData.emotions,
        emotionIntensity: emotionData.intensity.toString(),
        emotionTransition: emotionData.transition,
        voiceCompatibility: {
          recommendedVoices: voiceCompatibility.recommendedVoices.map(v => v.id),
          compatibilityScores: Object.fromEntries(voiceCompatibility.compatibilityScores)
        },
        prosodyRecommendations: this.generateProsodyRecommendations(emotionData)
      });
      
      emotionAnalytics.push(analytics);
      
      // Update segment with detected emotion
      segment.emotion = emotionData.primaryEmotion;
      segment.emotionConfidence = emotionData.confidence;
    }
    
    return emotionAnalytics;
  }

  private async extractAudioSegment(audioUrl: string, startTime: number, endTime: number): Promise<string> {
    // Placeholder implementation - would use FFmpeg to extract audio segment
    // In production, this would call the FFmpeg processor to extract the specific time range
    return `${audioUrl}?start=${startTime}&end=${endTime}`;
  }

  private generateProsodyRecommendations(emotionData: any): any {
    const recommendations = {
      pitch: 0,
      speed: 1.0,
      volume: 0.7,
      energy: 0.7
    };
    
    switch (emotionData.primaryEmotion) {
      case 'happy':
        recommendations.pitch = 3.5;
        recommendations.speed = 1.1;
        recommendations.volume = 0.8;
        recommendations.energy = 0.9;
        break;
      case 'sad':
        recommendations.pitch = -2.8;
        recommendations.speed = 0.8;
        recommendations.volume = 0.6;
        recommendations.energy = 0.4;
        break;
      case 'excited':
        recommendations.pitch = 5.2;
        recommendations.speed = 1.3;
        recommendations.volume = 0.9;
        recommendations.energy = 1.0;
        break;
      case 'angry':
        recommendations.pitch = 1.5;
        recommendations.speed = 1.2;
        recommendations.volume = 0.9;
        recommendations.energy = 0.95;
        break;
      default:
        // neutral settings already set
    }
    
    return recommendations;
  }

  private async optimizeSegmentTiming(
    segments: CaptionPhrase[],
    settings: CaptionSyncSettings
  ): Promise<CaptionPhrase[]> {
    // Optimize timing to ensure readability and natural flow
    const optimized = [...segments];
    
    for (let i = 0; i < optimized.length; i++) {
      const segment = optimized[i];
      const wordCount = segment.words.length;
      const duration = segment.timestamp.end - segment.timestamp.start;
      const readingTime = (wordCount / settings.readingSpeed) * 60;
      
      // If segment is too fast or too slow, adjust timing
      if (readingTime > duration * 1.5) {
        // Segment is too fast - extend duration if possible
        if (i < optimized.length - 1) {
          const nextSegment = optimized[i + 1];
          const gap = nextSegment.timestamp.start - segment.timestamp.end;
          const extension = Math.min(gap * 0.5, readingTime - duration);
          segment.timestamp.end += extension;
        }
      } else if (readingTime < duration * 0.6) {
        // Segment is too slow - reduce duration if possible
        const reduction = Math.min(duration * 0.2, duration - readingTime);
        segment.timestamp.end -= reduction;
      }
    }
    
    return optimized;
  }

  private async createCaptionSegments(
    phrases: CaptionPhrase[],
    emotionAnalytics: EmotionAnalytics[],
    projectId: string,
    targetLanguage?: string
  ): Promise<CaptionSegment[]> {
    const captionSegments: CaptionSegment[] = [];
    
    for (let i = 0; i < phrases.length; i++) {
      const phrase = phrases[i];
      const emotionData = emotionAnalytics[i];
      
      // Translate text if target language is specified
      let translatedText = phrase.text;
      if (targetLanguage) {
        translatedText = await this.translationService.translateText(phrase.text, targetLanguage);
      }
      
      // Get optimal voice recommendation
      const optimalVoice = await voiceManagementEngine.getOptimalVoiceForText(
        translatedText,
        targetLanguage || 'en',
        phrase.emotion
      );
      
      const segment = await storage.createCaptionSegment({
        projectId,
        startTime: phrase.timestamp.start.toString(),
        endTime: phrase.timestamp.end.toString(),
        originalText: phrase.text,
        translatedText: targetLanguage ? translatedText : null,
        emotionType: phrase.emotion,
        emotionConfidence: phrase.emotionConfidence.toString(),
        voiceId: optimalVoice.id,
        voiceName: optimalVoice.name,
        prosodySettings: emotionData.prosodyRecommendations,
        isProcessed: false
      });
      
      captionSegments.push(segment);
      
      // Update emotion analytics with segment ID
      await storage.updateEmotionAnalytics(emotionData.id, {
        captionSegmentId: segment.id
      });
    }
    
    return captionSegments;
  }

  async regenerateSegmentWithVoice(
    segmentId: string,
    newVoiceId: string,
    customProsodySettings?: any
  ): Promise<{ audioUrl: string; updatedSegment: CaptionSegment }> {
    const segment = await storage.getCaptionSegment(segmentId);
    if (!segment) {
      throw new Error(`Caption segment not found: ${segmentId}`);
    }
    
    const textToSynthesize = segment.translatedText || segment.originalText;
    const prosodySettings = customProsodySettings || segment.prosodySettings;
    
    // Synthesize with emotion preservation
    const { audioUrl, emotionMetrics } = await voiceManagementEngine.synthesizeWithEmotionPreservation(
      textToSynthesize,
      newVoiceId,
      segment.emotionType || 'neutral',
      prosodySettings
    );
    
    // Update segment
    const updatedSegment = await storage.updateCaptionSegment(segmentId, {
      voiceId: newVoiceId,
      audioUrl,
      prosodySettings,
      isProcessed: true
    });
    
    return { audioUrl, updatedSegment };
  }

  async batchProcessSegments(
    projectId: string,
    voiceAssignments: Map<string, string>, // segmentId -> voiceId
    progressCallback?: (progress: number, currentSegment: string) => void
  ): Promise<CaptionSegment[]> {
    const segments = await storage.getCaptionSegmentsByProject(projectId);
    const processedSegments: CaptionSegment[] = [];
    
    for (let i = 0; i < segments.length; i++) {
      const segment = segments[i];
      const assignedVoiceId = voiceAssignments.get(segment.id);
      
      if (assignedVoiceId && !segment.isProcessed) {
        progressCallback?.(i / segments.length, segment.id);
        
        const { updatedSegment } = await this.regenerateSegmentWithVoice(
          segment.id,
          assignedVoiceId
        );
        
        processedSegments.push(updatedSegment);
      } else {
        processedSegments.push(segment);
      }
    }
    
    progressCallback?.(1.0, 'completed');
    return processedSegments;
  }
}

export const captionGenerationEngine = new CaptionGenerationEngine();