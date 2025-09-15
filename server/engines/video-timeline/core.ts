import { storage } from "../../storage";
import { TimelineManager } from "../../services/video/editing/timeline/manager";
import { FFmpegProcessor } from "../../services/audio/processing/ffmpeg/processor";
import type { VideoTimeline, InsertVideoTimeline, CaptionSegment } from "@shared/schema";

export interface TimelineLayer {
  id: string;
  type: 'video' | 'audio' | 'captions' | 'effects';
  name: string;
  visible: boolean;
  locked: boolean;
  opacity: number; // 0.0 to 1.0
  zIndex: number;
  clips: TimelineClip[];
}

export interface TimelineClip {
  id: string;
  layerId: string;
  startTime: number;
  endTime: number;
  sourceUrl: string;
  trimStart?: number;
  trimEnd?: number;
  volume?: number;
  speed?: number;
  effects?: ClipEffect[];
  transitions?: ClipTransition[];
}

export interface ClipEffect {
  id: string;
  type: string;
  parameters: { [key: string]: any };
  enabled: boolean;
  startTime?: number;
  endTime?: number;
}

export interface ClipTransition {
  id: string;
  type: 'fade' | 'crossfade' | 'slide' | 'zoom' | 'custom';
  duration: number;
  parameters: { [key: string]: any };
}

export interface SyncSettings {
  audioVideoSync: boolean;
  captionAudioSync: boolean;
  autoTrimSilence: boolean;
  crossfadeDuration: number;
  snapToGrid: boolean;
  gridSize: number; // milliseconds
}

export class VideoTimelineEngine {
  private timelineManager: TimelineManager;
  private ffmpegProcessor: FFmpegProcessor;
  
  constructor() {
    this.timelineManager = new TimelineManager();
    this.ffmpegProcessor = new FFmpegProcessor();
  }

  async createProjectTimeline(
    projectId: string,
    originalVideoUrl: string,
    duration: number
  ): Promise<VideoTimeline> {
    const timelineData = this.initializeTimelineStructure(originalVideoUrl, duration);
    
    return await storage.createVideoTimeline({
      projectId,
      timelineData,
      layers: timelineData.layers,
      transitions: [],
      effects: [],
      synchronizationSettings: this.getDefaultSyncSettings(),
      renderSettings: this.getDefaultRenderSettings()
    });
  }

  private initializeTimelineStructure(videoUrl: string, duration: number): any {
    const videoLayer: TimelineLayer = {
      id: 'video-main',
      type: 'video',
      name: 'Main Video',
      visible: true,
      locked: false,
      opacity: 1.0,
      zIndex: 1,
      clips: [{
        id: 'video-clip-1',
        layerId: 'video-main',
        startTime: 0,
        endTime: duration,
        sourceUrl: videoUrl,
        volume: 1.0,
        speed: 1.0,
        effects: [],
        transitions: []
      }]
    };

    const audioLayer: TimelineLayer = {
      id: 'audio-main',
      type: 'audio',
      name: 'Original Audio',
      visible: true,
      locked: false,
      opacity: 1.0,
      zIndex: 2,
      clips: []
    };

    const dubbedAudioLayer: TimelineLayer = {
      id: 'audio-dubbed',
      type: 'audio',
      name: 'Dubbed Audio',
      visible: true,
      locked: false,
      opacity: 1.0,
      zIndex: 3,
      clips: []
    };

    const captionsLayer: TimelineLayer = {
      id: 'captions-main',
      type: 'captions',
      name: 'Captions',
      visible: true,
      locked: false,
      opacity: 1.0,
      zIndex: 4,
      clips: []
    };

    return {
      duration,
      layers: [videoLayer, audioLayer, dubbedAudioLayer, captionsLayer],
      markers: [],
      keyframes: [],
      metadata: {
        fps: 30,
        resolution: { width: 1920, height: 1080 },
        aspectRatio: '16:9'
      }
    };
  }

  async synchronizeCaptionsWithAudio(
    timelineId: string,
    captionSegments: CaptionSegment[]
  ): Promise<VideoTimeline> {
    const timeline = await storage.getVideoTimeline(timelineId);
    if (!timeline) {
      throw new Error('Timeline not found');
    }

    const timelineData = timeline.timelineData as any;
    const dubbedAudioLayer = timelineData.layers.find((l: TimelineLayer) => l.id === 'audio-dubbed');
    const captionsLayer = timelineData.layers.find((l: TimelineLayer) => l.id === 'captions-main');

    if (!dubbedAudioLayer || !captionsLayer) {
      throw new Error('Required timeline layers not found');
    }

    // Clear existing clips
    dubbedAudioLayer.clips = [];
    captionsLayer.clips = [];

    // Add synchronized clips for each caption segment
    for (const segment of captionSegments) {
      const startTime = parseFloat(segment.startTime);
      const endTime = parseFloat(segment.endTime);

      // Add audio clip if segment has audio
      if (segment.audioUrl) {
        dubbedAudioLayer.clips.push({
          id: `audio-${segment.id}`,
          layerId: 'audio-dubbed',
          startTime,
          endTime,
          sourceUrl: segment.audioUrl,
          volume: 1.0,
          speed: 1.0,
          effects: [],
          transitions: this.generateAudioTransitions(startTime, endTime)
        });
      }

      // Add caption clip
      captionsLayer.clips.push({
        id: `caption-${segment.id}`,
        layerId: 'captions-main',
        startTime,
        endTime,
        sourceUrl: '', // Caption text stored in clip metadata
        effects: [],
        transitions: []
      });
    }

    // Apply crossfade transitions between audio clips
    this.applyAudioCrossfades(dubbedAudioLayer.clips);

    // Update timeline
    const updatedTimeline = await storage.updateVideoTimeline(timelineId, {
      timelineData,
      layers: timelineData.layers
    });

    return updatedTimeline;
  }

  private generateAudioTransitions(startTime: number, endTime: number): ClipTransition[] {
    const transitions: ClipTransition[] = [];

    // Add fade in at the beginning
    if (startTime > 0) {
      transitions.push({
        id: `fadein-${Date.now()}`,
        type: 'fade',
        duration: 0.1, // 100ms fade in
        parameters: { type: 'in', curve: 'linear' }
      });
    }

    // Add fade out at the end
    transitions.push({
      id: `fadeout-${Date.now()}`,
      type: 'fade',
      duration: 0.1, // 100ms fade out
      parameters: { type: 'out', curve: 'linear' }
    });

    return transitions;
  }

  private applyAudioCrossfades(clips: TimelineClip[]): void {
    // Sort clips by start time
    clips.sort((a, b) => a.startTime - b.startTime);

    for (let i = 0; i < clips.length - 1; i++) {
      const currentClip = clips[i];
      const nextClip = clips[i + 1];

      // Check if clips are adjacent or overlapping
      const gap = nextClip.startTime - currentClip.endTime;
      
      if (gap <= 0.2) { // Less than 200ms gap
        // Add crossfade transition
        const crossfadeDuration = Math.min(0.15, Math.abs(gap) + 0.05);
        
        nextClip.transitions = nextClip.transitions || [];
        nextClip.transitions.push({
          id: `crossfade-${i}`,
          type: 'crossfade',
          duration: crossfadeDuration,
          parameters: { 
            curve: 'smooth',
            overlap: gap < 0 ? Math.abs(gap) : 0
          }
        });
      }
    }
  }

  async addEffectToLayer(
    timelineId: string,
    layerId: string,
    effect: ClipEffect
  ): Promise<VideoTimeline> {
    const timeline = await storage.getVideoTimeline(timelineId);
    if (!timeline) {
      throw new Error('Timeline not found');
    }

    const timelineData = timeline.timelineData as any;
    const layer = timelineData.layers.find((l: TimelineLayer) => l.id === layerId);
    
    if (!layer) {
      throw new Error('Layer not found');
    }

    // Add effect to all clips in the layer
    layer.clips.forEach((clip: TimelineClip) => {
      clip.effects = clip.effects || [];
      clip.effects.push({ ...effect, id: `${effect.id}-${clip.id}` });
    });

    return await storage.updateVideoTimeline(timelineId, {
      timelineData,
      effects: [...(timeline.effects as any[]), effect]
    });
  }

  async exportTimeline(
    timelineId: string,
    outputFormat: string = 'mp4',
    quality: 'draft' | 'standard' | 'high' | 'ultra' = 'standard'
  ): Promise<{ exportUrl: string; exportProgress: number }> {
    const timeline = await storage.getVideoTimeline(timelineId);
    if (!timeline) {
      throw new Error('Timeline not found');
    }

    const renderSettings = this.getRenderSettings(outputFormat, quality);
    
    // Update timeline with render settings
    await storage.updateVideoTimeline(timelineId, {
      renderSettings: { ...timeline.renderSettings as any, ...renderSettings }
    });

    // Start export process
    const exportUrl = await this.timelineManager.exportTimeline(
      timeline.timelineData as any,
      renderSettings
    );

    return {
      exportUrl,
      exportProgress: 0 // Would be updated by the export process
    };
  }

  private getDefaultSyncSettings(): SyncSettings {
    return {
      audioVideoSync: true,
      captionAudioSync: true,
      autoTrimSilence: false,
      crossfadeDuration: 0.15,
      snapToGrid: true,
      gridSize: 100 // 100ms grid
    };
  }

  private getDefaultRenderSettings(): any {
    return {
      format: 'mp4',
      codec: 'h264',
      resolution: { width: 1920, height: 1080 },
      framerate: 30,
      bitrate: '5000k',
      audioBitrate: '192k',
      audioSampleRate: 48000
    };
  }

  private getRenderSettings(format: string, quality: string): any {
    const qualitySettings = {
      draft: { bitrate: '1000k', resolution: { width: 1280, height: 720 } },
      standard: { bitrate: '5000k', resolution: { width: 1920, height: 1080 } },
      high: { bitrate: '8000k', resolution: { width: 1920, height: 1080 } },
      ultra: { bitrate: '15000k', resolution: { width: 3840, height: 2160 } }
    };

    return {
      format,
      ...qualitySettings[quality],
      codec: format === 'mp4' ? 'h264' : 'vp9',
      audioBitrate: quality === 'draft' ? '128k' : '192k'
    };
  }

  async adjustTimelineSync(
    timelineId: string,
    syncAdjustments: { [clipId: string]: number }
  ): Promise<VideoTimeline> {
    const timeline = await storage.getVideoTimeline(timelineId);
    if (!timeline) {
      throw new Error('Timeline not found');
    }

    const timelineData = timeline.timelineData as any;

    // Apply sync adjustments to clips
    timelineData.layers.forEach((layer: TimelineLayer) => {
      layer.clips.forEach((clip: TimelineClip) => {
        const adjustment = syncAdjustments[clip.id];
        if (adjustment !== undefined) {
          clip.startTime += adjustment;
          clip.endTime += adjustment;
        }
      });
    });

    return await storage.updateVideoTimeline(timelineId, {
      timelineData
    });
  }

  async generatePreview(
    timelineId: string,
    startTime: number,
    duration: number = 10
  ): Promise<string> {
    const timeline = await storage.getVideoTimeline(timelineId);
    if (!timeline) {
      throw new Error('Timeline not found');
    }

    // Generate a preview clip from the timeline
    const previewUrl = await this.timelineManager.generatePreview(
      timeline.timelineData as any,
      startTime,
      duration,
      { 
        resolution: { width: 640, height: 360 },
        bitrate: '1000k',
        format: 'mp4'
      }
    );

    return previewUrl;
  }
}

export const videoTimelineEngine = new VideoTimelineEngine();