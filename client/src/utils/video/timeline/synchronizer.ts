import type { ProcessedCaptionSegment, CaptionSegmentTiming } from "@/types/captions/segment";
import type { EmotionAnalysisResult } from "@/types/audio/emotion";

export interface SynchronizationOptions {
  preserveOriginalTiming?: boolean;
  allowTimingAdjustment?: boolean;
  maxTimingDeviation?: number; // seconds
  minimumSegmentGap?: number; // seconds
  emotionSmoothingFactor?: number; // 0.0 to 1.0
  lipSyncAccuracy?: number; // 0.0 to 1.0
  speedAdjustmentTolerance?: number; // 0.0 to 1.0
}

export interface SynchronizationResult {
  success: boolean;
  adjustedSegments: ProcessedCaptionSegment[];
  timingAdjustments: Array<{
    segmentId: string;
    originalTiming: CaptionSegmentTiming;
    adjustedTiming: CaptionSegmentTiming;
    adjustmentReason: string;
    confidence: number;
  }>;
  overallAccuracy: number; // 0.0 to 1.0
  warnings: string[];
  errors: string[];
  statistics: {
    totalAdjustments: number;
    averageTimingDeviation: number;
    maxTimingDeviation: number;
    segmentsRequiringSpeedAdjustment: number;
    lipSyncAccuracy?: number;
  };
}

export interface TimelineConflict {
  type: 'overlap' | 'gap' | 'speed_mismatch' | 'emotion_transition';
  segmentIds: string[];
  startTime: number;
  endTime: number;
  severity: 'low' | 'medium' | 'high';
  description: string;
  suggestedResolution: string;
  autoResolvable: boolean;
}

export interface EmotionTransition {
  fromSegmentId: string;
  toSegmentId: string;
  fromEmotion: string;
  toEmotion: string;
  transitionTime: number; // seconds
  abruptness: number; // 0.0 to 1.0, higher = more abrupt
  needsSmoothing: boolean;
  suggestedCrossfadeDuration?: number;
}

export class TimelineSynchronizer {
  private videoDuration: number = 0;
  private audioSampleRate: number = 44100;
  private frameRate: number = 30;

  constructor(videoDuration: number, frameRate: number = 30, audioSampleRate: number = 44100) {
    this.videoDuration = videoDuration;
    this.frameRate = frameRate;
    this.audioSampleRate = audioSampleRate;
  }

  /**
   * Synchronize caption segments with video timeline
   */
  synchronizeSegments(
    segments: ProcessedCaptionSegment[],
    options: SynchronizationOptions = {}
  ): SynchronizationResult {
    const {
      preserveOriginalTiming = false,
      allowTimingAdjustment = true,
      maxTimingDeviation = 2.0,
      minimumSegmentGap = 0.1,
      emotionSmoothingFactor = 0.3,
    } = options;

    const adjustedSegments: ProcessedCaptionSegment[] = [];
    const timingAdjustments: any[] = [];
    const warnings: string[] = [];
    const errors: string[] = [];

    // Sort segments by start time
    const sortedSegments = [...segments].sort((a, b) => a.timing.startTime - b.timing.startTime);

    // Detect conflicts
    const conflicts = this.detectTimelineConflicts(sortedSegments, minimumSegmentGap);
    
    // Process each segment
    for (let i = 0; i < sortedSegments.length; i++) {
      const segment = sortedSegments[i];
      const nextSegment = sortedSegments[i + 1];
      
      let adjustedSegment = { ...segment };
      let hasAdjustments = false;

      // Check for timing conflicts
      const segmentConflicts = conflicts.filter(c => c.segmentIds.includes(segment.id));
      
      if (segmentConflicts.length > 0 && allowTimingAdjustment) {
        const timingAdjustment = this.resolveTimingConflicts(
          segment,
          nextSegment,
          segmentConflicts,
          maxTimingDeviation
        );
        
        if (timingAdjustment) {
          adjustedSegment.timing = timingAdjustment.adjustedTiming;
          timingAdjustments.push({
            segmentId: segment.id,
            originalTiming: segment.timing,
            adjustedTiming: timingAdjustment.adjustedTiming,
            adjustmentReason: timingAdjustment.reason,
            confidence: timingAdjustment.confidence,
          });
          hasAdjustments = true;
        }
      }

      // Apply emotion smoothing
      if (emotionSmoothingFactor > 0 && nextSegment) {
        const emotionTransition = this.analyzeEmotionTransition(adjustedSegment, nextSegment);
        
        if (emotionTransition.needsSmoothing) {
          const smoothingResult = this.applyEmotionSmoothing(
            adjustedSegment,
            nextSegment,
            emotionSmoothingFactor
          );
          
          if (smoothingResult) {
            adjustedSegment = smoothingResult.adjustedSegment;
            hasAdjustments = true;
            
            if (smoothingResult.warning) {
              warnings.push(smoothingResult.warning);
            }
          }
        }
      }

      // Validate segment timing
      const validation = this.validateSegmentTiming(adjustedSegment);
      if (!validation.isValid) {
        errors.push(...validation.errors);
        if (validation.correctedSegment) {
          adjustedSegment = validation.correctedSegment;
          hasAdjustments = true;
        }
      }

      // Update sync metadata
      if (hasAdjustments) {
        adjustedSegment.sync = {
          ...adjustedSegment.sync,
          isManuallyAdjusted: false,
          originalTiming: segment.timing,
          adjustmentReason: 'Automatic synchronization',
          syncConfidence: this.calculateSyncConfidence(adjustedSegment, segment),
        };
      }

      adjustedSegments.push(adjustedSegment);
    }

    // Calculate overall accuracy
    const overallAccuracy = this.calculateOverallAccuracy(segments, adjustedSegments);

    // Generate statistics
    const statistics = this.generateSyncStatistics(segments, adjustedSegments, timingAdjustments);

    return {
      success: errors.length === 0,
      adjustedSegments,
      timingAdjustments,
      overallAccuracy,
      warnings,
      errors,
      statistics,
    };
  }

  /**
   * Detect conflicts in timeline
   */
  private detectTimelineConflicts(
    segments: ProcessedCaptionSegment[],
    minimumGap: number
  ): TimelineConflict[] {
    const conflicts: TimelineConflict[] = [];

    for (let i = 0; i < segments.length - 1; i++) {
      const current = segments[i];
      const next = segments[i + 1];

      const currentEnd = current.timing.endTime;
      const nextStart = next.timing.startTime;
      const gap = nextStart - currentEnd;

      // Check for overlaps
      if (gap < 0) {
        conflicts.push({
          type: 'overlap',
          segmentIds: [current.id, next.id],
          startTime: nextStart,
          endTime: currentEnd,
          severity: Math.abs(gap) > 1.0 ? 'high' : 'medium',
          description: `Segments overlap by ${Math.abs(gap).toFixed(2)} seconds`,
          suggestedResolution: 'Adjust timing or trim segments',
          autoResolvable: Math.abs(gap) < 0.5,
        });
      }

      // Check for insufficient gaps
      if (gap > 0 && gap < minimumGap) {
        conflicts.push({
          type: 'gap',
          segmentIds: [current.id, next.id],
          startTime: currentEnd,
          endTime: nextStart,
          severity: 'low',
          description: `Gap too small: ${gap.toFixed(2)}s (minimum: ${minimumGap}s)`,
          suggestedResolution: 'Extend previous segment or delay next segment',
          autoResolvable: true,
        });
      }

      // Check for emotion transitions that are too abrupt
      if (current.emotion && next.emotion) {
        const emotionTransition = this.analyzeEmotionTransition(current, next);
        if (emotionTransition.abruptness > 0.8) {
          conflicts.push({
            type: 'emotion_transition',
            segmentIds: [current.id, next.id],
            startTime: currentEnd,
            endTime: nextStart,
            severity: 'medium',
            description: `Abrupt emotion change: ${current.emotion.emotionType} → ${next.emotion.emotionType}`,
            suggestedResolution: 'Add emotion transition or crossfade',
            autoResolvable: true,
          });
        }
      }
    }

    return conflicts;
  }

  /**
   * Resolve timing conflicts
   */
  private resolveTimingConflicts(
    segment: ProcessedCaptionSegment,
    nextSegment: ProcessedCaptionSegment | undefined,
    conflicts: TimelineConflict[],
    maxDeviation: number
  ): { adjustedTiming: CaptionSegmentTiming; reason: string; confidence: number } | null {
    const overlapConflict = conflicts.find(c => c.type === 'overlap');
    
    if (overlapConflict && nextSegment) {
      const overlapDuration = segment.timing.endTime - nextSegment.timing.startTime;
      
      if (Math.abs(overlapDuration) <= maxDeviation) {
        // Adjust end time to just before next segment starts
        const adjustedEndTime = nextSegment.timing.startTime - 0.05; // 50ms gap
        
        if (adjustedEndTime > segment.timing.startTime) {
          return {
            adjustedTiming: {
              ...segment.timing,
              endTime: adjustedEndTime,
              duration: adjustedEndTime - segment.timing.startTime,
            },
            reason: 'Resolved overlap conflict',
            confidence: 0.8,
          };
        }
      }
    }

    const gapConflict = conflicts.find(c => c.type === 'gap');
    
    if (gapConflict && nextSegment) {
      const gap = nextSegment.timing.startTime - segment.timing.endTime;
      
      if (gap < 0.1 && gap > 0) {
        // Extend current segment to fill small gap
        const adjustedEndTime = nextSegment.timing.startTime - 0.01; // 10ms gap
        
        return {
          adjustedTiming: {
            ...segment.timing,
            endTime: adjustedEndTime,
            duration: adjustedEndTime - segment.timing.startTime,
          },
          reason: 'Filled small gap',
          confidence: 0.9,
        };
      }
    }

    return null;
  }

  /**
   * Analyze emotion transition between segments
   */
  private analyzeEmotionTransition(
    fromSegment: ProcessedCaptionSegment,
    toSegment: ProcessedCaptionSegment
  ): EmotionTransition {
    const fromEmotion = fromSegment.emotion?.emotionType || 'neutral';
    const toEmotion = toSegment.emotion?.emotionType || 'neutral';
    
    const transitionTime = toSegment.timing.startTime - fromSegment.timing.endTime;
    
    // Define emotion compatibility matrix
    const emotionCompatibility: Record<string, Record<string, number>> = {
      happy: { happy: 1.0, excited: 0.8, neutral: 0.6, sad: 0.2, angry: 0.1 },
      excited: { excited: 1.0, happy: 0.8, neutral: 0.5, angry: 0.4, sad: 0.2 },
      neutral: { neutral: 1.0, happy: 0.7, sad: 0.7, excited: 0.6, angry: 0.5 },
      sad: { sad: 1.0, neutral: 0.6, happy: 0.3, excited: 0.2, angry: 0.4 },
      angry: { angry: 1.0, excited: 0.5, neutral: 0.4, sad: 0.3, happy: 0.2 },
    };

    const compatibility = emotionCompatibility[fromEmotion]?.[toEmotion] || 0.5;
    const abruptness = 1.0 - compatibility;
    
    // Factor in transition time - shorter transitions are more abrupt
    const timeAdjustedAbruptness = abruptness * (1.0 - Math.min(transitionTime / 2.0, 1.0));

    return {
      fromSegmentId: fromSegment.id,
      toSegmentId: toSegment.id,
      fromEmotion,
      toEmotion,
      transitionTime,
      abruptness: timeAdjustedAbruptness,
      needsSmoothing: timeAdjustedAbruptness > 0.6,
      suggestedCrossfadeDuration: timeAdjustedAbruptness > 0.8 ? 0.5 : 0.2,
    };
  }

  /**
   * Apply emotion smoothing between segments
   */
  private applyEmotionSmoothing(
    segment: ProcessedCaptionSegment,
    nextSegment: ProcessedCaptionSegment,
    smoothingFactor: number
  ): { adjustedSegment: ProcessedCaptionSegment; warning?: string } | null {
    if (!segment.emotion || !nextSegment.emotion) {
      return null;
    }

    const transition = this.analyzeEmotionTransition(segment, nextSegment);
    
    if (!transition.needsSmoothing) {
      return null;
    }

    // Create gradual emotion transition in voice settings
    const adjustedSegment = { ...segment };
    
    if (adjustedSegment.voice) {
      const fromIntensity = segment.emotion.intensity || 0.5;
      const toIntensity = nextSegment.emotion.intensity || 0.5;
      
      // Gradually adjust voice parameters towards next emotion
      const blendFactor = smoothingFactor * 0.3; // Conservative blending
      
      adjustedSegment.voice = {
        ...adjustedSegment.voice,
        energy: adjustedSegment.voice.energy + (toIntensity * 100 - adjustedSegment.voice.energy) * blendFactor,
        pitch: adjustedSegment.voice.pitch + (this.getEmotionPitchTarget(nextSegment.emotion.emotionType) - adjustedSegment.voice.pitch) * blendFactor,
      };
    }

    return {
      adjustedSegment,
      warning: `Applied emotion smoothing between ${segment.emotion.emotionType} and ${nextSegment.emotion.emotionType}`,
    };
  }

  /**
   * Get target pitch for emotion
   */
  private getEmotionPitchTarget(emotion: string): number {
    const pitchTargets: Record<string, number> = {
      happy: 1.2,
      excited: 1.4,
      neutral: 1.0,
      sad: 0.8,
      angry: 0.7,
      surprised: 1.3,
    };
    
    return pitchTargets[emotion] || 1.0;
  }

  /**
   * Validate segment timing
   */
  private validateSegmentTiming(segment: ProcessedCaptionSegment): {
    isValid: boolean;
    errors: string[];
    correctedSegment?: ProcessedCaptionSegment;
  } {
    const errors: string[] = [];
    let correctedSegment: ProcessedCaptionSegment | undefined;

    // Check if timing is within video bounds
    if (segment.timing.startTime < 0) {
      errors.push(`Segment ${segment.id} starts before video beginning`);
      correctedSegment = {
        ...segment,
        timing: {
          ...segment.timing,
          startTime: 0,
          duration: segment.timing.endTime - 0,
        },
      };
    }

    if (segment.timing.endTime > this.videoDuration) {
      errors.push(`Segment ${segment.id} extends beyond video end`);
      correctedSegment = {
        ...(correctedSegment || segment),
        timing: {
          ...(correctedSegment || segment).timing,
          endTime: this.videoDuration,
          duration: this.videoDuration - (correctedSegment || segment).timing.startTime,
        },
      };
    }

    // Check for minimum duration
    const minDuration = 0.1; // 100ms minimum
    if (segment.timing.duration < minDuration) {
      errors.push(`Segment ${segment.id} duration too short: ${segment.timing.duration}s`);
    }

    // Check for maximum duration
    const maxDuration = 30; // 30 seconds maximum
    if (segment.timing.duration > maxDuration) {
      errors.push(`Segment ${segment.id} duration too long: ${segment.timing.duration}s`);
    }

    return {
      isValid: errors.length === 0,
      errors,
      correctedSegment,
    };
  }

  /**
   * Calculate synchronization confidence
   */
  private calculateSyncConfidence(
    adjustedSegment: ProcessedCaptionSegment,
    originalSegment: ProcessedCaptionSegment
  ): number {
    const timingDeviation = Math.abs(
      adjustedSegment.timing.startTime - originalSegment.timing.startTime
    ) + Math.abs(
      adjustedSegment.timing.endTime - originalSegment.timing.endTime
    );

    // Confidence decreases with timing deviation
    const timingConfidence = Math.max(0, 1.0 - timingDeviation / 2.0);
    
    // Factor in text confidence if available
    const textConfidence = originalSegment.text.confidence || 0.8;
    
    // Factor in emotion confidence if available
    const emotionConfidence = adjustedSegment.emotion?.emotionConfidence || 0.7;

    return (timingConfidence + textConfidence + emotionConfidence) / 3;
  }

  /**
   * Calculate overall synchronization accuracy
   */
  private calculateOverallAccuracy(
    originalSegments: ProcessedCaptionSegment[],
    adjustedSegments: ProcessedCaptionSegment[]
  ): number {
    if (originalSegments.length !== adjustedSegments.length) {
      return 0;
    }

    let totalDeviation = 0;
    let maxDeviation = 0;

    for (let i = 0; i < originalSegments.length; i++) {
      const original = originalSegments[i];
      const adjusted = adjustedSegments[i];

      const startDeviation = Math.abs(adjusted.timing.startTime - original.timing.startTime);
      const endDeviation = Math.abs(adjusted.timing.endTime - original.timing.endTime);
      const segmentDeviation = startDeviation + endDeviation;

      totalDeviation += segmentDeviation;
      maxDeviation = Math.max(maxDeviation, segmentDeviation);
    }

    const averageDeviation = totalDeviation / originalSegments.length;
    
    // Accuracy decreases with average deviation
    return Math.max(0, 1.0 - averageDeviation / 5.0);
  }

  /**
   * Generate synchronization statistics
   */
  private generateSyncStatistics(
    originalSegments: ProcessedCaptionSegment[],
    adjustedSegments: ProcessedCaptionSegment[],
    timingAdjustments: any[]
  ) {
    const deviations = timingAdjustments.map(adj => {
      const startDev = Math.abs(adj.adjustedTiming.startTime - adj.originalTiming.startTime);
      const endDev = Math.abs(adj.adjustedTiming.endTime - adj.originalTiming.endTime);
      return startDev + endDev;
    });

    return {
      totalAdjustments: timingAdjustments.length,
      averageTimingDeviation: deviations.length > 0 ? deviations.reduce((a, b) => a + b, 0) / deviations.length : 0,
      maxTimingDeviation: deviations.length > 0 ? Math.max(...deviations) : 0,
      segmentsRequiringSpeedAdjustment: adjustedSegments.filter(s => 
        s.voice && (s.voice.speed !== 1.0 || s.voice.pitch !== 1.0)
      ).length,
    };
  }

  /**
   * Generate timing recommendations
   */
  generateTimingRecommendations(segments: ProcessedCaptionSegment[]): Array<{
    segmentId: string;
    recommendation: string;
    priority: 'low' | 'medium' | 'high';
    estimatedImprovement: number;
  }> {
    const recommendations: any[] = [];
    const conflicts = this.detectTimelineConflicts(segments, 0.1);

    conflicts.forEach(conflict => {
      conflict.segmentIds.forEach(segmentId => {
        recommendations.push({
          segmentId,
          recommendation: conflict.suggestedResolution,
          priority: conflict.severity,
          estimatedImprovement: conflict.autoResolvable ? 0.8 : 0.6,
        });
      });
    });

    return recommendations;
  }
}

export const timelineSynchronizer = new TimelineSynchronizer(0);

/**
 * Utility function to create synchronizer for specific video
 */
export function createTimelineSynchronizer(
  videoDuration: number,
  frameRate: number = 30,
  audioSampleRate: number = 44100
): TimelineSynchronizer {
  return new TimelineSynchronizer(videoDuration, frameRate, audioSampleRate);
}

/**
 * Utility function for quick segment validation
 */
export function validateSegmentTiming(
  segment: ProcessedCaptionSegment,
  videoDuration: number
): boolean {
  return (
    segment.timing.startTime >= 0 &&
    segment.timing.endTime <= videoDuration &&
    segment.timing.duration > 0.1 &&
    segment.timing.duration <= 30 &&
    segment.timing.startTime < segment.timing.endTime
  );
}
