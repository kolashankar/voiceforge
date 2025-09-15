import { storage } from "../../storage";
import { EmotionDetector } from "../../services/audio/analysis/emotion/detector";
import type { EmotionAnalytics, InsertEmotionAnalytics } from "@shared/schema";

export interface EmotionProfile {
  emotion: string;
  intensity: number; // 0.0 to 1.0
  confidence: number; // 0.0 to 1.0
  duration: number; // seconds
  timestamp: number; // start time in seconds
}

export interface EmotionTransition {
  fromEmotion: string;
  toEmotion: string;
  transitionPoint: number; // timestamp
  smoothness: number; // 0.0 to 1.0
}

export interface EmotionConsistencyScore {
  overallConsistency: number;
  emotionStability: number;
  naturalTransitions: number;
  intensityVariation: number;
}

export class EmotionAnalysisEngine {
  private emotionDetector: EmotionDetector;
  
  constructor() {
    this.emotionDetector = new EmotionDetector();
  }

  async analyzeProjectEmotions(projectId: string): Promise<{
    emotionProfile: EmotionProfile[];
    transitions: EmotionTransition[];
    consistencyScore: EmotionConsistencyScore;
    recommendations: string[];
  }> {
    const segments = await storage.getCaptionSegmentsByProject(projectId);
    const emotionProfiles: EmotionProfile[] = [];
    const transitions: EmotionTransition[] = [];
    
    for (let i = 0; i < segments.length; i++) {
      const segment = segments[i];
      
      // Create emotion profile for this segment
      const profile: EmotionProfile = {
        emotion: segment.emotionType || 'neutral',
        intensity: parseFloat(segment.emotionConfidence || '0.5'),
        confidence: parseFloat(segment.emotionConfidence || '0.5'),
        duration: parseFloat(segment.endTime) - parseFloat(segment.startTime),
        timestamp: parseFloat(segment.startTime)
      };
      
      emotionProfiles.push(profile);
      
      // Detect transitions between segments
      if (i > 0) {
        const prevProfile = emotionProfiles[i - 1];
        if (prevProfile.emotion !== profile.emotion) {
          transitions.push({
            fromEmotion: prevProfile.emotion,
            toEmotion: profile.emotion,
            transitionPoint: profile.timestamp,
            smoothness: this.calculateTransitionSmoothness(prevProfile, profile)
          });
        }
      }
    }
    
    const consistencyScore = this.calculateConsistencyScore(emotionProfiles, transitions);
    const recommendations = this.generateRecommendations(emotionProfiles, transitions, consistencyScore);
    
    return {
      emotionProfile: emotionProfiles,
      transitions,
      consistencyScore,
      recommendations
    };
  }

  private calculateTransitionSmoothness(prev: EmotionProfile, current: EmotionProfile): number {
    const timeDiff = current.timestamp - (prev.timestamp + prev.duration);
    const intensityDiff = Math.abs(current.intensity - prev.intensity);
    
    // Smoother transitions have smaller time gaps and intensity differences
    const timeScore = Math.max(0, 1 - timeDiff / 2.0); // 2 second max gap
    const intensityScore = 1 - intensityDiff;
    
    return (timeScore + intensityScore) / 2;
  }

  private calculateConsistencyScore(
    profiles: EmotionProfile[],
    transitions: EmotionTransition[]
  ): EmotionConsistencyScore {
    if (profiles.length === 0) {
      return {
        overallConsistency: 0,
        emotionStability: 0,
        naturalTransitions: 0,
        intensityVariation: 0
      };
    }
    
    // Calculate emotion stability
    const emotionCounts = profiles.reduce((counts, profile) => {
      counts[profile.emotion] = (counts[profile.emotion] || 0) + 1;
      return counts;
    }, {} as Record<string, number>);
    
    const maxCount = Math.max(...Object.values(emotionCounts));
    const emotionStability = maxCount / profiles.length;
    
    // Calculate natural transitions
    const avgTransitionSmoothness = transitions.length > 0
      ? transitions.reduce((sum, t) => sum + t.smoothness, 0) / transitions.length
      : 1.0;
    
    // Calculate intensity variation
    const intensities = profiles.map(p => p.intensity);
    const avgIntensity = intensities.reduce((sum, i) => sum + i, 0) / intensities.length;
    const intensityVariance = intensities.reduce((sum, i) => sum + Math.pow(i - avgIntensity, 2), 0) / intensities.length;
    const intensityVariation = 1 - Math.min(intensityVariance, 1.0);
    
    const overallConsistency = (emotionStability + avgTransitionSmoothness + intensityVariation) / 3;
    
    return {
      overallConsistency,
      emotionStability,
      naturalTransitions: avgTransitionSmoothness,
      intensityVariation
    };
  }

  private generateRecommendations(
    profiles: EmotionProfile[],
    transitions: EmotionTransition[],
    consistencyScore: EmotionConsistencyScore
  ): string[] {
    const recommendations: string[] = [];
    
    if (consistencyScore.overallConsistency < 0.6) {
      recommendations.push("Consider reviewing emotion consistency across segments");
    }
    
    if (consistencyScore.emotionStability < 0.5) {
      recommendations.push("Too many emotion changes - consider consolidating similar emotions");
    }
    
    if (consistencyScore.naturalTransitions < 0.7) {
      recommendations.push("Some emotion transitions are abrupt - consider smoother prosody adjustments");
    }
    
    if (consistencyScore.intensityVariation < 0.6) {
      recommendations.push("Intensity levels vary significantly - consider normalizing emotion intensity");
    }
    
    // Analyze specific emotion patterns
    const emotionCounts = profiles.reduce((counts, profile) => {
      counts[profile.emotion] = (counts[profile.emotion] || 0) + 1;
      return counts;
    }, {} as Record<string, number>);
    
    if (emotionCounts['neutral'] && emotionCounts['neutral'] / profiles.length > 0.8) {
      recommendations.push("Content appears mostly neutral - consider adding more emotional variation");
    }
    
    if (transitions.length > profiles.length * 0.8) {
      recommendations.push("Frequent emotion changes detected - consider grouping similar emotions");
    }
    
    return recommendations.length > 0 ? recommendations : ["Emotion analysis looks good!"];
  }

  async preserveEmotionInSynthesis(
    originalEmotion: string,
    targetVoiceId: string,
    intensityLevel: number
  ): Promise<{
    prosodyAdjustments: any;
    voiceSettings: any;
    preservationScore: number;
  }> {
    // Calculate optimal prosody settings for emotion preservation
    const prosodyAdjustments = this.calculateEmotionProsody(originalEmotion, intensityLevel);
    
    // Voice-specific adjustments
    const voiceSettings = this.adaptToVoiceCharacteristics(targetVoiceId, originalEmotion);
    
    // Calculate how well the emotion can be preserved with this voice
    const preservationScore = this.calculateEmotionPreservationScore(
      originalEmotion,
      targetVoiceId,
      intensityLevel
    );
    
    return {
      prosodyAdjustments,
      voiceSettings,
      preservationScore
    };
  }

  private calculateEmotionProsody(emotion: string, intensity: number): any {
    const baseSettings = {
      pitch: 0,
      speed: 1.0,
      volume: 0.7,
      energy: 0.7
    };
    
    const emotionMappings = {
      happy: { pitch: 4.0, speed: 1.15, volume: 0.85, energy: 0.9 },
      sad: { pitch: -3.0, speed: 0.8, volume: 0.6, energy: 0.4 },
      excited: { pitch: 6.0, speed: 1.3, volume: 0.9, energy: 1.0 },
      angry: { pitch: 2.0, speed: 1.2, volume: 0.9, energy: 0.95 },
      calm: { pitch: -1.5, speed: 0.9, volume: 0.65, energy: 0.5 },
      surprised: { pitch: 5.0, speed: 1.1, volume: 0.8, energy: 0.85 },
      fearful: { pitch: 3.0, speed: 1.1, volume: 0.55, energy: 0.6 },
      neutral: { pitch: 0, speed: 1.0, volume: 0.7, energy: 0.7 }
    };
    
    const emotionSettings = emotionMappings[emotion as keyof typeof emotionMappings] || emotionMappings.neutral;
    
    // Apply intensity scaling
    return {
      pitch: baseSettings.pitch + (emotionSettings.pitch * intensity),
      speed: baseSettings.speed + ((emotionSettings.speed - baseSettings.speed) * intensity),
      volume: baseSettings.volume + ((emotionSettings.volume - baseSettings.volume) * intensity),
      energy: baseSettings.energy + ((emotionSettings.energy - baseSettings.energy) * intensity)
    };
  }

  private adaptToVoiceCharacteristics(voiceId: string, emotion: string): any {
    // Voice-specific emotion adaptation
    const voiceAdaptations = {
      'female-en-1': {
        happy: { pitchBoost: 1.2, energyBoost: 1.1 },
        sad: { pitchReduction: 1.3, volumeReduction: 1.2 }
      },
      'male-en-1': {
        angry: { pitchBoost: 0.8, energyBoost: 1.3 },
        calm: { speedReduction: 1.1, volumeReduction: 1.1 }
      }
    };
    
    const adaptation = voiceAdaptations[voiceId as keyof typeof voiceAdaptations]?.[emotion as keyof any];
    
    return adaptation || {
      pitchBoost: 1.0,
      energyBoost: 1.0,
      speedReduction: 1.0,
      volumeReduction: 1.0
    };
  }

  private calculateEmotionPreservationScore(
    emotion: string,
    voiceId: string,
    intensity: number
  ): number {
    // Base preservation scores by emotion complexity
    const emotionComplexity = {
      neutral: 0.9,
      happy: 0.8,
      sad: 0.85,
      excited: 0.75,
      angry: 0.7,
      calm: 0.9,
      surprised: 0.7,
      fearful: 0.65
    };
    
    const baseScore = emotionComplexity[emotion as keyof typeof emotionComplexity] || 0.7;
    
    // Intensity affects preservation difficulty
    const intensityPenalty = intensity > 0.8 ? 0.1 : 0;
    
    // Voice-specific preservation capabilities
    const voiceCapabilityScore = this.getVoiceEmotionCapability(voiceId, emotion);
    
    return Math.max(0, Math.min(1, baseScore - intensityPenalty + voiceCapabilityScore));
  }

  private getVoiceEmotionCapability(voiceId: string, emotion: string): number {
    // Voice-emotion compatibility scores
    const voiceCapabilities = {
      'female-en-1': {
        happy: 0.1, sad: 0.05, excited: 0.08, neutral: 0.05
      },
      'male-en-1': {
        angry: 0.1, calm: 0.08, neutral: 0.05, sad: 0.03
      }
    };
    
    return voiceCapabilities[voiceId as keyof typeof voiceCapabilities]?.[emotion as keyof any] || 0;
  }
}

export const emotionAnalysisEngine = new EmotionAnalysisEngine();