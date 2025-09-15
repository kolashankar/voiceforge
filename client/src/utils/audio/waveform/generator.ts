import type { AudioSegmentData } from "@/types/captions/segment";
import type { EmotionType } from "@/types/audio/emotion";

export interface WaveformGenerationOptions {
  width?: number;
  height?: number;
  barWidth?: number;
  barSpacing?: number;
  sampleRate?: number;
  smoothing?: number; // 0.0 to 1.0
  amplitudeScale?: number; // multiplier for amplitude
  frequencyRange?: {
    min: number; // Hz
    max: number; // Hz
  };
  colorScheme?: 'default' | 'emotion' | 'gradient' | 'custom';
  emotionData?: Array<{
    startTime: number;
    endTime: number;
    emotion: EmotionType;
    intensity: number;
  }>;
}

export interface WaveformData {
  amplitudes: number[]; // 0.0 to 1.0
  frequencies?: number[][]; // spectral data
  timeLabels: number[]; // time markers in seconds
  peaks: number[]; // peak positions
  rms: number[]; // RMS energy values
  spectralCentroid?: number[]; // spectral centroid over time
  metadata: {
    duration: number;
    sampleRate: number;
    channels: number;
    maxAmplitude: number;
    avgAmplitude: number;
    dynamicRange: number;
  };
}

export interface EmotionColorMapping {
  [key: string]: {
    primary: string;
    secondary: string;
    gradient: string[];
  };
}

const defaultEmotionColors: EmotionColorMapping = {
  happy: {
    primary: 'hsl(158 64% 52%)',
    secondary: 'hsl(158 64% 72%)',
    gradient: ['hsl(158 64% 52%)', 'hsl(158 84% 62%)'],
  },
  neutral: {
    primary: 'hsl(215 20% 65%)',
    secondary: 'hsl(215 20% 85%)',
    gradient: ['hsl(215 20% 65%)', 'hsl(215 40% 75%)'],
  },
  sad: {
    primary: 'hsl(221 83% 53%)',
    secondary: 'hsl(221 83% 73%)',
    gradient: ['hsl(221 83% 53%)', 'hsl(221 63% 63%)'],
  },
  excited: {
    primary: 'hsl(38 92% 50%)',
    secondary: 'hsl(38 92% 70%)',
    gradient: ['hsl(38 92% 50%)', 'hsl(38 72% 60%)'],
  },
  angry: {
    primary: 'hsl(0 62% 50%)',
    secondary: 'hsl(0 62% 70%)',
    gradient: ['hsl(0 62% 50%)', 'hsl(0 82% 60%)'],
  },
};

export class WaveformGenerator {
  private audioContext: AudioContext | null = null;
  private analyzerNode: AnalyserNode | null = null;

  constructor() {
    if (typeof window !== 'undefined' && 'AudioContext' in window) {
      this.audioContext = new AudioContext();
    }
  }

  /**
   * Generate waveform data from audio file
   */
  async generateFromFile(file: File, options: WaveformGenerationOptions = {}): Promise<WaveformData> {
    if (!this.audioContext) {
      throw new Error('AudioContext not supported');
    }

    try {
      const arrayBuffer = await file.arrayBuffer();
      const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
      
      return this.generateFromAudioBuffer(audioBuffer, options);
    } catch (error) {
      console.error('Error generating waveform from file:', error);
      throw new Error('Failed to generate waveform from audio file');
    }
  }

  /**
   * Generate waveform data from audio URL
   */
  async generateFromUrl(url: string, options: WaveformGenerationOptions = {}): Promise<WaveformData> {
    if (!this.audioContext) {
      throw new Error('AudioContext not supported');
    }

    try {
      const response = await fetch(url);
      const arrayBuffer = await response.arrayBuffer();
      const audioBuffer = await this.audioContext.decodeAudioData(arrayBuffer);
      
      return this.generateFromAudioBuffer(audioBuffer, options);
    } catch (error) {
      console.error('Error generating waveform from URL:', error);
      throw new Error('Failed to generate waveform from audio URL');
    }
  }

  /**
   * Generate waveform data from AudioBuffer
   */
  generateFromAudioBuffer(audioBuffer: AudioBuffer, options: WaveformGenerationOptions = {}): WaveformData {
    const {
      width = 800,
      height = 100,
      sampleRate = audioBuffer.sampleRate,
      smoothing = 0.1,
      amplitudeScale = 1.0,
    } = options;

    const channelData = audioBuffer.getChannelData(0); // Use first channel
    const duration = audioBuffer.duration;
    const samplesPerBar = Math.floor(channelData.length / width);
    
    const amplitudes: number[] = [];
    const rms: number[] = [];
    const peaks: number[] = [];
    const timeLabels: number[] = [];
    
    let maxAmplitude = 0;
    let totalAmplitude = 0;
    let previousSmoothed = 0;

    // Process audio data in chunks
    for (let i = 0; i < width; i++) {
      const startSample = i * samplesPerBar;
      const endSample = Math.min(startSample + samplesPerBar, channelData.length);
      
      // Calculate amplitude for this bar
      let sum = 0;
      let sumSquares = 0;
      let peak = 0;
      
      for (let j = startSample; j < endSample; j++) {
        const sample = Math.abs(channelData[j]);
        sum += sample;
        sumSquares += sample * sample;
        peak = Math.max(peak, sample);
      }
      
      const avgAmplitude = sum / (endSample - startSample);
      const rmsValue = Math.sqrt(sumSquares / (endSample - startSample));
      
      // Apply smoothing
      const smoothedAmplitude = smoothing * previousSmoothed + (1 - smoothing) * avgAmplitude;
      previousSmoothed = smoothedAmplitude;
      
      // Scale amplitude
      const scaledAmplitude = Math.min(smoothedAmplitude * amplitudeScale, 1.0);
      
      amplitudes.push(scaledAmplitude);
      rms.push(rmsValue);
      peaks.push(peak);
      timeLabels.push((i / width) * duration);
      
      maxAmplitude = Math.max(maxAmplitude, scaledAmplitude);
      totalAmplitude += scaledAmplitude;
    }

    const avgAmplitude = totalAmplitude / amplitudes.length;
    const dynamicRange = maxAmplitude - Math.min(...amplitudes);

    return {
      amplitudes,
      rms,
      peaks,
      timeLabels,
      metadata: {
        duration,
        sampleRate,
        channels: audioBuffer.numberOfChannels,
        maxAmplitude,
        avgAmplitude,
        dynamicRange,
      },
    };
  }

  /**
   * Generate synthetic waveform data for demonstration
   */
  generateSynthetic(duration: number, options: WaveformGenerationOptions = {}): WaveformData {
    const { width = 800, emotionData } = options;
    
    const amplitudes: number[] = [];
    const rms: number[] = [];
    const peaks: number[] = [];
    const timeLabels: number[] = [];
    
    let maxAmplitude = 0;
    let totalAmplitude = 0;

    for (let i = 0; i < width; i++) {
      const time = (i / width) * duration;
      timeLabels.push(time);
      
      // Base waveform with some variation
      let amplitude = 0.3 + 0.4 * Math.sin(i * 0.1) + 0.2 * Math.random();
      
      // Apply emotion-based modifications
      if (emotionData) {
        const currentEmotion = this.getEmotionAtTime(time, emotionData);
        if (currentEmotion) {
          amplitude *= this.getEmotionAmplitudeMultiplier(currentEmotion.emotion, currentEmotion.intensity);
        }
      }
      
      // Add some peaks and variations
      if (Math.random() < 0.1) {
        amplitude *= 1.5; // Random peaks
      }
      
      amplitude = Math.min(amplitude, 1.0);
      
      amplitudes.push(amplitude);
      rms.push(amplitude * 0.8); // RMS is typically lower than peak
      peaks.push(amplitude);
      
      maxAmplitude = Math.max(maxAmplitude, amplitude);
      totalAmplitude += amplitude;
    }

    const avgAmplitude = totalAmplitude / amplitudes.length;
    const dynamicRange = maxAmplitude - Math.min(...amplitudes);

    return {
      amplitudes,
      rms,
      peaks,
      timeLabels,
      metadata: {
        duration,
        sampleRate: 44100,
        channels: 1,
        maxAmplitude,
        avgAmplitude,
        dynamicRange,
      },
    };
  }

  /**
   * Get emotion at specific time
   */
  private getEmotionAtTime(time: number, emotionData: Array<{
    startTime: number;
    endTime: number;
    emotion: EmotionType;
    intensity: number;
  }>) {
    return emotionData.find(e => time >= e.startTime && time <= e.endTime);
  }

  /**
   * Get amplitude multiplier based on emotion
   */
  private getEmotionAmplitudeMultiplier(emotion: EmotionType, intensity: number): number {
    const baseMultipliers = {
      happy: 1.2,
      excited: 1.5,
      angry: 1.4,
      sad: 0.7,
      neutral: 1.0,
      surprised: 1.3,
      disgusted: 0.8,
      fearful: 0.6,
    };
    
    const baseMultiplier = baseMultipliers[emotion] || 1.0;
    return baseMultiplier * (0.5 + intensity * 0.5);
  }

  /**
   * Apply emotion-based coloring to waveform data
   */
  applyEmotionColors(
    waveformData: WaveformData, 
    emotionData: Array<{
      startTime: number;
      endTime: number;
      emotion: EmotionType;
      intensity: number;
    }>,
    colorMapping: EmotionColorMapping = defaultEmotionColors
  ) {
    const { timeLabels } = waveformData;
    const colorData: Array<{
      index: number;
      color: string;
      emotion: EmotionType;
      intensity: number;
    }> = [];

    timeLabels.forEach((time, index) => {
      const emotion = this.getEmotionAtTime(time, emotionData);
      if (emotion) {
        const colors = colorMapping[emotion.emotion] || colorMapping.neutral;
        colorData.push({
          index,
          color: colors.primary,
          emotion: emotion.emotion,
          intensity: emotion.intensity,
        });
      } else {
        colorData.push({
          index,
          color: colorMapping.neutral.primary,
          emotion: 'neutral',
          intensity: 0.5,
        });
      }
    });

    return colorData;
  }

  /**
   * Create canvas element with rendered waveform
   */
  renderToCanvas(
    waveformData: WaveformData, 
    options: WaveformGenerationOptions = {}
  ): HTMLCanvasElement {
    const {
      width = 800,
      height = 100,
      barWidth = 2,
      barSpacing = 1,
      colorScheme = 'default',
      emotionData,
    } = options;

    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('Failed to get canvas context');
    }

    // Clear canvas
    ctx.clearRect(0, 0, width, height);

    const { amplitudes } = waveformData;
    const barTotalWidth = barWidth + barSpacing;
    const maxBars = Math.floor(width / barTotalWidth);
    
    // Get colors for emotion-based rendering
    let colorData: any[] = [];
    if (colorScheme === 'emotion' && emotionData) {
      colorData = this.applyEmotionColors(waveformData, emotionData);
    }

    // Render waveform bars
    amplitudes.slice(0, maxBars).forEach((amplitude, index) => {
      const x = index * barTotalWidth;
      const barHeight = amplitude * height;
      const y = (height - barHeight) / 2;

      // Set color based on scheme
      if (colorScheme === 'emotion' && colorData[index]) {
        ctx.fillStyle = colorData[index].color;
      } else if (colorScheme === 'gradient') {
        const gradient = ctx.createLinearGradient(0, 0, 0, height);
        gradient.addColorStop(0, 'hsl(243 75% 59%)');
        gradient.addColorStop(1, 'hsl(158 64% 52%)');
        ctx.fillStyle = gradient;
      } else {
        ctx.fillStyle = 'hsl(243 75% 59%)';
      }

      ctx.fillRect(x, y, barWidth, barHeight);
    });

    return canvas;
  }

  /**
   * Cleanup resources
   */
  dispose() {
    if (this.audioContext && this.audioContext.state !== 'closed') {
      this.audioContext.close();
    }
    this.audioContext = null;
    this.analyzerNode = null;
  }
}

export const waveformGenerator = new WaveformGenerator();

/**
 * Utility function to create waveform from audio element
 */
export async function createWaveformFromAudio(
  audioElement: HTMLAudioElement,
  options: WaveformGenerationOptions = {}
): Promise<WaveformData> {
  return new Promise((resolve, reject) => {
    audioElement.addEventListener('canplaythrough', async () => {
      try {
        // This is a simplified approach - in practice you'd need to 
        // process the actual audio data from the element
        const duration = audioElement.duration;
        const waveformData = waveformGenerator.generateSynthetic(duration, options);
        resolve(waveformData);
      } catch (error) {
        reject(error);
      }
    });

    audioElement.addEventListener('error', reject);
  });
}

/**
 * Utility function to extract audio features for emotion analysis
 */
export function extractAudioFeatures(waveformData: WaveformData): AudioSegmentData {
  const { amplitudes, rms, peaks, metadata } = waveformData;
  
  // Calculate pitch contour (simplified)
  const pitchContour = amplitudes.map((amp, index) => {
    // This is a very simplified pitch estimation
    // In practice, you'd use autocorrelation, FFT, etc.
    const baseFreq = 100; // Hz
    const variation = (amp - 0.5) * 200; // Frequency variation
    return Math.max(baseFreq + variation, 50);
  });

  // Calculate energy contour
  const energyContour = rms.map(rms => rms * 100); // Convert to percentage

  return {
    waveformData: amplitudes,
    pitchContour,
    energyContour,
    duration: metadata.duration,
    sampleRate: metadata.sampleRate,
    format: 'processed',
  };
}
