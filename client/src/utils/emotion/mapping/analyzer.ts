import type { 
  EmotionType, 
  EmotionAnalysisResult, 
  EmotionMapping, 
  VoiceEmotionCompatibility,
  EmotionTransferResult 
} from "@/types/audio/emotion";
import type { Voice } from "@shared/schema";

export interface EmotionMappingConfig {
  preservationLevel: number; // 0.0 to 1.0
  culturalAdaptation: boolean;
  sourceCulture?: string;
  targetCulture?: string;
  allowIntensityAdjustment: boolean;
  crossEmotionBlending: boolean;
  temporalSmoothing: number; // 0.0 to 1.0
}

export interface EmotionCluster {
  dominantEmotion: EmotionType;
  emotions: EmotionAnalysisResult[];
  startTime: number;
  endTime: number;
  duration: number;
  averageIntensity: number;
  stability: number; // 0.0 to 1.0
  transitions: Array<{
    fromEmotion: EmotionType;
    toEmotion: EmotionType;
    timestamp: number;
    abruptness: number;
  }>;
}

export interface CulturalEmotionProfile {
  culture: string;
  emotionIntensityFactors: Record<EmotionType, number>;
  emotionFrequency: Record<EmotionType, number>;
  socialEmotionRules: Array<{
    context: string;
    allowedEmotions: EmotionType[];
    restrictedEmotions: EmotionType[];
    intensityLimits: { min: number; max: number };
  }>;
  emotionTransitionPatterns: Record<string, {
    fromEmotion: EmotionType;
    toEmotion: EmotionType;
    culturalAcceptability: number;
    recommendedTransitionTime: number;
  }>;
}

export class EmotionMappingAnalyzer {
  private culturalProfiles: Map<string, CulturalEmotionProfile> = new Map();
  private emotionCompatibilityMatrix: Record<string, Record<string, number>> = {};
  private voiceEmotionCache: Map<string, VoiceEmotionCompatibility> = new Map();

  constructor() {
    this.initializeEmotionCompatibilityMatrix();
    this.initializeCulturalProfiles();
  }

  /**
   * Analyze emotion patterns in audio segments
   */
  analyzeEmotionPatterns(emotions: EmotionAnalysisResult[]): {
    clusters: EmotionCluster[];
    dominantEmotions: EmotionType[];
    emotionStability: number;
    transitionFrequency: number;
    averageIntensity: number;
    emotionDistribution: Record<EmotionType, number>;
  } {
    if (emotions.length === 0) {
      return {
        clusters: [],
        dominantEmotions: [],
        emotionStability: 0,
        transitionFrequency: 0,
        averageIntensity: 0,
        emotionDistribution: {} as Record<EmotionType, number>,
      };
    }

    // Sort emotions by timestamp
    const sortedEmotions = [...emotions].sort((a, b) => a.timestamp - b.timestamp);

    // Create emotion clusters
    const clusters = this.createEmotionClusters(sortedEmotions);

    // Calculate dominant emotions
    const emotionCounts = new Map<EmotionType, number>();
    sortedEmotions.forEach(emotion => {
      emotionCounts.set(emotion.emotion, (emotionCounts.get(emotion.emotion) || 0) + 1);
    });

    const dominantEmotions = Array.from(emotionCounts.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([emotion]) => emotion);

    // Calculate emotion stability
    const emotionStability = this.calculateEmotionStability(sortedEmotions);

    // Calculate transition frequency
    const transitions = this.calculateEmotionTransitions(sortedEmotions);
    const transitionFrequency = transitions.length / (sortedEmotions.length - 1 || 1);

    // Calculate average intensity
    const averageIntensity = sortedEmotions.reduce((sum, emotion) => 
      sum + emotion.confidence, 0) / sortedEmotions.length;

    // Calculate emotion distribution
    const totalEmotions = sortedEmotions.length;
    const emotionDistribution: Record<EmotionType, number> = {} as Record<EmotionType, number>;
    
    emotionCounts.forEach((count, emotion) => {
      emotionDistribution[emotion] = count / totalEmotions;
    });

    return {
      clusters,
      dominantEmotions,
      emotionStability,
      transitionFrequency,
      averageIntensity,
      emotionDistribution,
    };
  }

  /**
   * Create emotion mapping between source and target
   */
  createEmotionMapping(
    sourceEmotion: EmotionAnalysisResult,
    targetLanguage: string,
    config: EmotionMappingConfig
  ): EmotionMapping {
    const targetEmotion = this.mapEmotionCulturally(
      sourceEmotion.emotion,
      config.sourceCulture || 'en-US',
      config.targetCulture || targetLanguage
    );

    // Calculate preservation level adjustments
    const preservationFactor = config.preservationLevel;
    
    // Base adaptation rules
    const baseRules = this.getBaseAdaptationRules(sourceEmotion.emotion, targetEmotion);
    
    // Apply cultural adjustments
    const culturalAdjustments = this.getCulturalAdjustments(
      targetEmotion,
      config.targetCulture || targetLanguage
    );

    // Blend rules based on preservation level
    const adaptationRules = {
      pitchAdjustment: this.blendValues(
        1.0, // neutral
        baseRules.pitchAdjustment * culturalAdjustments.pitchFactor,
        preservationFactor
      ),
      speedAdjustment: this.blendValues(
        1.0,
        baseRules.speedAdjustment * culturalAdjustments.speedFactor,
        preservationFactor
      ),
      energyAdjustment: this.blendValues(
        1.0,
        baseRules.energyAdjustment * culturalAdjustments.energyFactor,
        preservationFactor
      ),
      toneShift: preservationFactor > 0.7 ? 'none' : baseRules.toneShift,
    };

    // Calculate voice characteristics
    const voiceCharacteristics = this.calculateVoiceCharacteristics(
      sourceEmotion,
      targetEmotion,
      config
    );

    return {
      sourceEmotion: sourceEmotion.emotion,
      targetEmotion,
      preservationLevel: config.preservationLevel,
      adaptationRules: adaptationRules as EmotionMapping['adaptationRules'],
      voiceCharacteristics,
    };
  }

  /**
   * Analyze voice compatibility with emotion
   */
  analyzeVoiceEmotionCompatibility(
    voice: Voice,
    emotions: EmotionType[]
  ): VoiceEmotionCompatibility {
    const cacheKey = `${voice.id}-${emotions.join(',')}`;
    
    if (this.voiceEmotionCache.has(cacheKey)) {
      return this.voiceEmotionCache.get(cacheKey)!;
    }

    const emotionSupport: VoiceEmotionCompatibility['emotionSupport'] = {} as any;
    const recommendedForEmotions: EmotionType[] = [];
    const limitations: string[] = [];

    emotions.forEach(emotion => {
      const compatibility = this.calculateVoiceEmotionCompatibility(voice, emotion);
      
      emotionSupport[emotion] = {
        naturalness: compatibility.naturalness,
        expressiveness: compatibility.expressiveness,
        believability: compatibility.believability,
        recommendedIntensity: compatibility.recommendedIntensity,
      };

      if (compatibility.overallScore > 0.7) {
        recommendedForEmotions.push(emotion);
      }

      if (compatibility.overallScore < 0.4) {
        limitations.push(`Limited ${emotion} expression capability`);
      }
    });

    // Calculate overall compatibility
    const overallCompatibility = Object.values(emotionSupport)
      .reduce((sum, support) => sum + (support.naturalness + support.expressiveness + support.believability) / 3, 0) / emotions.length;

    const result: VoiceEmotionCompatibility = {
      voiceId: voice.id,
      voiceName: voice.name,
      emotionSupport,
      overallCompatibility,
      recommendedForEmotions,
      limitations: limitations.length > 0 ? limitations : undefined,
    };

    this.voiceEmotionCache.set(cacheKey, result);
    return result;
  }

  /**
   * Perform emotion transfer analysis
   */
  performEmotionTransfer(
    originalEmotion: EmotionAnalysisResult,
    targetEmotion: EmotionAnalysisResult,
    voice: Voice,
    config: EmotionMappingConfig
  ): EmotionTransferResult {
    // Calculate preservation accuracy
    const preservationAccuracy = this.calculatePreservationAccuracy(
      originalEmotion,
      targetEmotion,
      config.preservationLevel
    );

    // Calculate naturalness
    const voiceCompatibility = this.calculateVoiceEmotionCompatibility(voice, targetEmotion.emotion);
    const naturalness = voiceCompatibility.naturalness;

    // Cultural adaptation analysis
    const culturalAdaptation = config.culturalAdaptation ? {
      originalCulture: config.sourceCulture || 'en-US',
      targetCulture: config.targetCulture || 'en-US',
      adaptationScore: this.calculateCulturalAdaptationScore(
        originalEmotion.emotion,
        targetEmotion.emotion,
        config.sourceCulture || 'en-US',
        config.targetCulture || 'en-US'
      ),
    } : undefined;

    // Quality metrics
    const qualityMetrics = {
      emotionalConsistency: this.calculateEmotionalConsistency(originalEmotion, targetEmotion),
      temporalStability: this.calculateTemporalStability([originalEmotion, targetEmotion]),
      intensityPreservation: Math.abs(originalEmotion.confidence - targetEmotion.confidence) / Math.max(originalEmotion.confidence, targetEmotion.confidence),
      transitionSmoothness: config.temporalSmoothing,
    };

    return {
      originalEmotion,
      transferredEmotion: targetEmotion,
      preservationAccuracy,
      naturalness,
      culturalAdaptation,
      qualityMetrics,
    };
  }

  /**
   * Get emotion recommendations for voice selection
   */
  getEmotionBasedVoiceRecommendations(
    emotions: EmotionAnalysisResult[],
    availableVoices: Voice[],
    config: EmotionMappingConfig
  ): Array<{
    voice: Voice;
    compatibility: VoiceEmotionCompatibility;
    overallScore: number;
    strengthAreas: EmotionType[];
    weaknessAreas: EmotionType[];
    recommendations: string[];
  }> {
    const emotionTypes = Array.from(new Set(emotions.map(e => e.emotion)));
    
    return availableVoices.map(voice => {
      const compatibility = this.analyzeVoiceEmotionCompatibility(voice, emotionTypes);
      
      const strengthAreas: EmotionType[] = [];
      const weaknessAreas: EmotionType[] = [];
      
      Object.entries(compatibility.emotionSupport).forEach(([emotion, support]) => {
        const avgScore = (support.naturalness + support.expressiveness + support.believability) / 3;
        if (avgScore > 0.7) {
          strengthAreas.push(emotion as EmotionType);
        } else if (avgScore < 0.4) {
          weaknessAreas.push(emotion as EmotionType);
        }
      });

      const recommendations: string[] = [];
      
      if (strengthAreas.length > weaknessAreas.length) {
        recommendations.push(`Excellent for ${strengthAreas.join(', ')} emotions`);
      }
      
      if (weaknessAreas.length > 0) {
        recommendations.push(`Consider alternative voice for ${weaknessAreas.join(', ')}`);
      }

      if (compatibility.overallCompatibility > 0.8) {
        recommendations.push('Highly recommended for this emotional content');
      }

      return {
        voice,
        compatibility,
        overallScore: compatibility.overallCompatibility,
        strengthAreas,
        weaknessAreas,
        recommendations,
      };
    }).sort((a, b) => b.overallScore - a.overallScore);
  }

  /**
   * Initialize emotion compatibility matrix
   */
  private initializeEmotionCompatibilityMatrix(): void {
    this.emotionCompatibilityMatrix = {
      happy: { happy: 1.0, excited: 0.8, neutral: 0.6, surprised: 0.7, sad: 0.2, angry: 0.1, fearful: 0.2, disgusted: 0.3 },
      excited: { excited: 1.0, happy: 0.8, surprised: 0.7, neutral: 0.5, angry: 0.4, sad: 0.2, fearful: 0.3, disgusted: 0.2 },
      neutral: { neutral: 1.0, happy: 0.6, sad: 0.6, excited: 0.5, angry: 0.4, surprised: 0.5, fearful: 0.4, disgusted: 0.4 },
      sad: { sad: 1.0, neutral: 0.6, fearful: 0.5, happy: 0.2, excited: 0.1, angry: 0.3, surprised: 0.2, disgusted: 0.4 },
      angry: { angry: 1.0, excited: 0.4, disgusted: 0.6, neutral: 0.4, sad: 0.3, happy: 0.1, surprised: 0.3, fearful: 0.4 },
      surprised: { surprised: 1.0, excited: 0.7, happy: 0.7, neutral: 0.5, fearful: 0.6, angry: 0.3, sad: 0.2, disgusted: 0.3 },
      fearful: { fearful: 1.0, surprised: 0.6, sad: 0.5, neutral: 0.4, angry: 0.4, happy: 0.2, excited: 0.3, disgusted: 0.3 },
      disgusted: { disgusted: 1.0, angry: 0.6, sad: 0.4, neutral: 0.4, fearful: 0.3, surprised: 0.3, happy: 0.3, excited: 0.2 },
    };
  }

  /**
   * Initialize cultural emotion profiles
   */
  private initializeCulturalProfiles(): void {
    // Western culture profile (US/UK)
    this.culturalProfiles.set('en-US', {
      culture: 'en-US',
      emotionIntensityFactors: {
        happy: 1.0,
        excited: 1.0,
        neutral: 1.0,
        sad: 0.9,
        angry: 0.8,
        surprised: 1.0,
        fearful: 0.8,
        disgusted: 0.9,
      } as Record<EmotionType, number>,
      emotionFrequency: {
        happy: 0.25,
        excited: 0.15,
        neutral: 0.30,
        sad: 0.10,
        angry: 0.08,
        surprised: 0.07,
        fearful: 0.03,
        disgusted: 0.02,
      } as Record<EmotionType, number>,
      socialEmotionRules: [
        {
          context: 'professional',
          allowedEmotions: ['neutral', 'happy', 'excited'],
          restrictedEmotions: ['angry', 'sad', 'fearful'],
          intensityLimits: { min: 0.3, max: 0.8 },
        },
      ],
      emotionTransitionPatterns: {},
    });

    // Add more cultural profiles as needed
    // Asian culture profile (example)
    this.culturalProfiles.set('ja-JP', {
      culture: 'ja-JP',
      emotionIntensityFactors: {
        happy: 0.8, // More subdued expressions
        excited: 0.7,
        neutral: 1.2, // Higher preference for neutral
        sad: 0.7,
        angry: 0.6, // Much more restrained
        surprised: 0.8,
        fearful: 0.7,
        disgusted: 0.6,
      } as Record<EmotionType, number>,
      emotionFrequency: {
        happy: 0.20,
        excited: 0.10,
        neutral: 0.45,
        sad: 0.08,
        angry: 0.05,
        surprised: 0.07,
        fearful: 0.03,
        disgusted: 0.02,
      } as Record<EmotionType, number>,
      socialEmotionRules: [
        {
          context: 'formal',
          allowedEmotions: ['neutral', 'happy'],
          restrictedEmotions: ['angry', 'excited', 'sad'],
          intensityLimits: { min: 0.2, max: 0.6 },
        },
      ],
      emotionTransitionPatterns: {},
    });
  }

  /**
   * Create emotion clusters from time-series data
   */
  private createEmotionClusters(emotions: EmotionAnalysisResult[]): EmotionCluster[] {
    if (emotions.length === 0) return [];

    const clusters: EmotionCluster[] = [];
    let currentCluster: Partial<EmotionCluster> = {
      emotions: [emotions[0]],
      dominantEmotion: emotions[0].emotion,
      startTime: emotions[0].timestamp,
      endTime: emotions[0].timestamp,
    };

    for (let i = 1; i < emotions.length; i++) {
      const currentEmotion = emotions[i];
      const prevEmotion = emotions[i - 1];
      
      // Check if emotion is similar enough to be in same cluster
      const compatibility = this.emotionCompatibilityMatrix[prevEmotion.emotion]?.[currentEmotion.emotion] || 0;
      const timeDiff = currentEmotion.timestamp - prevEmotion.timestamp;
      
      if (compatibility > 0.6 && timeDiff < 3000) { // 3 second max gap
        // Add to current cluster
        currentCluster.emotions!.push(currentEmotion);
        currentCluster.endTime = currentEmotion.timestamp;
      } else {
        // Finalize current cluster and start new one
        if (currentCluster.emotions && currentCluster.emotions.length > 0) {
          clusters.push(this.finalizeCluster(currentCluster as EmotionCluster));
        }
        
        currentCluster = {
          emotions: [currentEmotion],
          dominantEmotion: currentEmotion.emotion,
          startTime: currentEmotion.timestamp,
          endTime: currentEmotion.timestamp,
        };
      }
    }

    // Add final cluster
    if (currentCluster.emotions && currentCluster.emotions.length > 0) {
      clusters.push(this.finalizeCluster(currentCluster as EmotionCluster));
    }

    return clusters;
  }

  /**
   * Finalize emotion cluster calculations
   */
  private finalizeCluster(cluster: Partial<EmotionCluster>): EmotionCluster {
    const emotions = cluster.emotions!;
    
    // Calculate dominant emotion
    const emotionCounts = new Map<EmotionType, number>();
    emotions.forEach(e => {
      emotionCounts.set(e.emotion, (emotionCounts.get(e.emotion) || 0) + 1);
    });
    
    const dominantEmotion = Array.from(emotionCounts.entries())
      .sort((a, b) => b[1] - a[1])[0][0];

    // Calculate average intensity
    const averageIntensity = emotions.reduce((sum, e) => sum + e.confidence, 0) / emotions.length;

    // Calculate stability
    const stability = this.calculateEmotionStability(emotions);

    // Calculate transitions
    const transitions = this.calculateEmotionTransitions(emotions);

    return {
      dominantEmotion,
      emotions,
      startTime: cluster.startTime!,
      endTime: cluster.endTime!,
      duration: (cluster.endTime! - cluster.startTime!) / 1000, // Convert to seconds
      averageIntensity,
      stability,
      transitions,
    };
  }

  /**
   * Calculate emotion stability
   */
  private calculateEmotionStability(emotions: EmotionAnalysisResult[]): number {
    if (emotions.length < 2) return 1.0;

    let stabilitySum = 0;
    for (let i = 1; i < emotions.length; i++) {
      const compatibility = this.emotionCompatibilityMatrix[emotions[i-1].emotion]?.[emotions[i].emotion] || 0;
      stabilitySum += compatibility;
    }

    return stabilitySum / (emotions.length - 1);
  }

  /**
   * Calculate emotion transitions
   */
  private calculateEmotionTransitions(emotions: EmotionAnalysisResult[]): Array<{
    fromEmotion: EmotionType;
    toEmotion: EmotionType;
    timestamp: number;
    abruptness: number;
  }> {
    const transitions: Array<{
      fromEmotion: EmotionType;
      toEmotion: EmotionType;
      timestamp: number;
      abruptness: number;
    }> = [];

    for (let i = 1; i < emotions.length; i++) {
      const fromEmotion = emotions[i - 1];
      const toEmotion = emotions[i];
      
      if (fromEmotion.emotion !== toEmotion.emotion) {
        const compatibility = this.emotionCompatibilityMatrix[fromEmotion.emotion]?.[toEmotion.emotion] || 0;
        const abruptness = 1.0 - compatibility;
        
        transitions.push({
          fromEmotion: fromEmotion.emotion,
          toEmotion: toEmotion.emotion,
          timestamp: toEmotion.timestamp,
          abruptness,
        });
      }
    }

    return transitions;
  }

  /**
   * Map emotion culturally
   */
  private mapEmotionCulturally(
    sourceEmotion: EmotionType,
    sourceCulture: string,
    targetCulture: string
  ): EmotionType {
    if (sourceCulture === targetCulture) {
      return sourceEmotion;
    }

    const targetProfile = this.culturalProfiles.get(targetCulture);
    if (!targetProfile) {
      return sourceEmotion;
    }

    // Apply cultural intensity factors
    const intensityFactor = targetProfile.emotionIntensityFactors[sourceEmotion];
    
    // If intensity factor is very low, map to a more culturally appropriate emotion
    if (intensityFactor < 0.5) {
      switch (sourceEmotion) {
        case 'excited':
          return 'happy';
        case 'angry':
          return 'neutral';
        default:
          return sourceEmotion;
      }
    }

    return sourceEmotion;
  }

  /**
   * Get base adaptation rules for emotion
   */
  private getBaseAdaptationRules(sourceEmotion: EmotionType, targetEmotion: EmotionType) {
    const emotionRules: Record<EmotionType, any> = {
      happy: { pitchAdjustment: 1.2, speedAdjustment: 1.1, energyAdjustment: 1.3, toneShift: 'brighter' },
      excited: { pitchAdjustment: 1.4, speedAdjustment: 1.3, energyAdjustment: 1.5, toneShift: 'brighter' },
      neutral: { pitchAdjustment: 1.0, speedAdjustment: 1.0, energyAdjustment: 1.0, toneShift: 'none' },
      sad: { pitchAdjustment: 0.8, speedAdjustment: 0.9, energyAdjustment: 0.7, toneShift: 'warmer' },
      angry: { pitchAdjustment: 0.7, speedAdjustment: 1.2, energyAdjustment: 1.4, toneShift: 'darker' },
      surprised: { pitchAdjustment: 1.3, speedAdjustment: 1.1, energyAdjustment: 1.2, toneShift: 'brighter' },
      fearful: { pitchAdjustment: 1.1, speedAdjustment: 0.9, energyAdjustment: 0.8, toneShift: 'none' },
      disgusted: { pitchAdjustment: 0.9, speedAdjustment: 0.8, energyAdjustment: 0.9, toneShift: 'darker' },
    };

    return emotionRules[targetEmotion] || emotionRules.neutral;
  }

  /**
   * Get cultural adjustments
   */
  private getCulturalAdjustments(emotion: EmotionType, culture: string) {
    const profile = this.culturalProfiles.get(culture);
    if (!profile) {
      return { pitchFactor: 1.0, speedFactor: 1.0, energyFactor: 1.0 };
    }

    const intensityFactor = profile.emotionIntensityFactors[emotion] || 1.0;
    
    return {
      pitchFactor: intensityFactor,
      speedFactor: Math.max(0.8, intensityFactor), // Speed less affected
      energyFactor: intensityFactor,
    };
  }

  /**
   * Blend values based on preservation level
   */
  private blendValues(original: number, target: number, preservationLevel: number): number {
    return original * preservationLevel + target * (1 - preservationLevel);
  }

  /**
   * Calculate voice characteristics
   */
  private calculateVoiceCharacteristics(
    sourceEmotion: EmotionAnalysisResult,
    targetEmotion: EmotionType,
    config: EmotionMappingConfig
  ) {
    const baseCharacteristics = {
      breathiness: 0.3,
      roughness: 0.2,
      tenseness: 0.3,
      resonance: 0.7,
    };

    // Adjust based on target emotion
    const emotionAdjustments: Record<EmotionType, any> = {
      happy: { breathiness: 0.2, roughness: 0.1, tenseness: 0.2, resonance: 0.8 },
      excited: { breathiness: 0.1, roughness: 0.2, tenseness: 0.4, resonance: 0.9 },
      sad: { breathiness: 0.5, roughness: 0.3, tenseness: 0.2, resonance: 0.5 },
      angry: { breathiness: 0.1, roughness: 0.6, tenseness: 0.8, resonance: 0.7 },
      neutral: baseCharacteristics,
      surprised: { breathiness: 0.2, roughness: 0.1, tenseness: 0.5, resonance: 0.8 },
      fearful: { breathiness: 0.4, roughness: 0.2, tenseness: 0.6, resonance: 0.6 },
      disgusted: { breathiness: 0.3, roughness: 0.4, tenseness: 0.4, resonance: 0.6 },
    };

    return emotionAdjustments[targetEmotion] || baseCharacteristics;
  }

  /**
   * Calculate voice emotion compatibility
   */
  private calculateVoiceEmotionCompatibility(voice: Voice, emotion: EmotionType) {
    // This would normally use ML models or voice analysis
    // For now, using heuristics based on voice characteristics
    
    const genderFactors: Record<string, Record<EmotionType, number>> = {
      female: {
        happy: 0.9,
        excited: 0.8,
        neutral: 0.8,
        sad: 0.7,
        angry: 0.6,
        surprised: 0.8,
        fearful: 0.7,
        disgusted: 0.6,
      },
      male: {
        happy: 0.8,
        excited: 0.7,
        neutral: 0.9,
        sad: 0.6,
        angry: 0.8,
        surprised: 0.7,
        fearful: 0.6,
        disgusted: 0.7,
      },
    };

    const genderFactor = genderFactors[voice.gender]?.[emotion] || 0.7;
    
    // Base compatibility scores
    const naturalness = genderFactor * (0.7 + Math.random() * 0.3);
    const expressiveness = genderFactor * (0.6 + Math.random() * 0.4);
    const believability = (naturalness + expressiveness) / 2;
    
    const recommendedIntensity = naturalness > 0.8 ? 'high' : 
                                naturalness > 0.6 ? 'medium' : 'low';

    return {
      naturalness,
      expressiveness,
      believability,
      recommendedIntensity: recommendedIntensity as any,
      overallScore: (naturalness + expressiveness + believability) / 3,
    };
  }

  /**
   * Calculate preservation accuracy
   */
  private calculatePreservationAccuracy(
    original: EmotionAnalysisResult,
    transferred: EmotionAnalysisResult,
    preservationLevel: number
  ): number {
    const emotionSimilarity = this.emotionCompatibilityMatrix[original.emotion]?.[transferred.emotion] || 0;
    const intensitySimilarity = 1 - Math.abs(original.confidence - transferred.confidence);
    const arousalSimilarity = 1 - Math.abs(original.arousal - transferred.arousal);
    const valenceSimilarity = 1 - Math.abs(original.valence - transferred.valence);
    
    const averageSimilarity = (emotionSimilarity + intensitySimilarity + arousalSimilarity + valenceSimilarity) / 4;
    
    return averageSimilarity * preservationLevel;
  }

  /**
   * Calculate cultural adaptation score
   */
  private calculateCulturalAdaptationScore(
    originalEmotion: EmotionType,
    transferredEmotion: EmotionType,
    sourceCulture: string,
    targetCulture: string
  ): number {
    if (sourceCulture === targetCulture) {
      return 1.0;
    }

    const targetProfile = this.culturalProfiles.get(targetCulture);
    if (!targetProfile) {
      return 0.7; // Default moderate adaptation
    }

    const culturalFrequency = targetProfile.emotionFrequency[transferredEmotion] || 0.1;
    const intensityFactor = targetProfile.emotionIntensityFactors[transferredEmotion] || 1.0;
    
    return (culturalFrequency * 2 + intensityFactor) / 3;
  }

  /**
   * Calculate emotional consistency
   */
  private calculateEmotionalConsistency(
    original: EmotionAnalysisResult,
    transferred: EmotionAnalysisResult
  ): number {
    const emotionConsistency = this.emotionCompatibilityMatrix[original.emotion]?.[transferred.emotion] || 0;
    const intensityConsistency = 1 - Math.abs(original.confidence - transferred.confidence);
    
    return (emotionConsistency + intensityConsistency) / 2;
  }

  /**
   * Calculate temporal stability
   */
  private calculateTemporalStability(emotions: EmotionAnalysisResult[]): number {
    if (emotions.length < 2) return 1.0;
    
    return this.calculateEmotionStability(emotions);
  }
}

export const emotionMappingAnalyzer = new EmotionMappingAnalyzer();

/**
 * Utility functions for common emotion mapping operations
 */

export function getEmotionColor(emotion: EmotionType): string {
  const colors: Record<EmotionType, string> = {
    happy: 'hsl(158 64% 52%)',
    excited: 'hsl(38 92% 50%)',
    neutral: 'hsl(215 20% 65%)',
    sad: 'hsl(221 83% 53%)',
    angry: 'hsl(0 62% 50%)',
    surprised: 'hsl(280 100% 70%)',
    fearful: 'hsl(45 100% 50%)',
    disgusted: 'hsl(120 100% 25%)',
  };
  
  return colors[emotion] || colors.neutral;
}

export function getEmotionIcon(emotion: EmotionType): string {
  const icons: Record<EmotionType, string> = {
    happy: 'fas fa-smile',
    excited: 'fas fa-laugh-beam',
    neutral: 'fas fa-meh',
    sad: 'fas fa-frown',
    angry: 'fas fa-angry',
    surprised: 'fas fa-surprise',
    fearful: 'fas fa-meh-blank',
    disgusted: 'fas fa-grimace',
  };
  
  return icons[emotion] || icons.neutral;
}

export function getEmotionIntensityLabel(intensity: number): string {
  if (intensity < 0.2) return 'Very Low';
  if (intensity < 0.4) return 'Low';
  if (intensity < 0.6) return 'Medium';
  if (intensity < 0.8) return 'High';
  return 'Very High';
}

export function createEmotionGradient(fromEmotion: EmotionType, toEmotion: EmotionType): string {
  const fromColor = getEmotionColor(fromEmotion);
  const toColor = getEmotionColor(toEmotion);
  return `linear-gradient(90deg, ${fromColor}, ${toColor})`;
}

export function isEmotionCompatible(emotion1: EmotionType, emotion2: EmotionType, threshold: number = 0.5): boolean {
  return emotionMappingAnalyzer['emotionCompatibilityMatrix'][emotion1]?.[emotion2] >= threshold;
}
