import { storage } from "../../storage";
import { GoogleCloudStorageManager } from "../../services/google/cloud/storage/manager";
import { TextToSpeechSynthesizer } from "../../services/google/cloud/text/speech/synthesizer";
import { EmotionDetector } from "../../services/audio/analysis/emotion/detector";
import type { Voice, VoiceClone, EmotionAnalytics } from "@shared/schema";

export interface VoiceProfile {
  id: string;
  name: string;
  gender: 'male' | 'female' | 'neutral';
  language: string;
  accent?: string;
  emotionCapabilities: string[];
  pitchRange: { min: number; max: number };
  speedRange: { min: number; max: number };
  waveformSignature: string;
  prosodyFeatures: {
    naturalness: number;
    expressiveness: number;
    clarity: number;
    warmth: number;
  };
}

export interface VoiceSettings {
  pitch: number; // -20 to +20 semitones
  speed: number; // 0.25x to 4.0x
  volume: number; // 0.0 to 1.0
  energy: number; // 0.0 to 1.0 (volume/intensity)
  emotion: string;
  emotionIntensity: number; // 0.0 to 1.0
  breathiness: number; // 0.0 to 1.0
  roughness: number; // 0.0 to 1.0
}

export interface EmotionMapping {
  emotion: string;
  pitchAdjustment: number;
  speedAdjustment: number;
  volumeAdjustment: number;
  prosodyMarkers: string[];
}

export class VoiceManagementEngine {
  private googleStorage: GoogleCloudStorageManager;
  private ttsService: TextToSpeechSynthesizer;
  private emotionDetector: EmotionDetector;
  
  // Predefined voice profiles with emotion capabilities
  private readonly voiceProfiles: Map<string, VoiceProfile> = new Map();
  
  // Emotion to voice characteristics mapping
  private readonly emotionMappings: Map<string, EmotionMapping> = new Map([
    ['happy', {
      emotion: 'happy',
      pitchAdjustment: 3.5,
      speedAdjustment: 1.1,
      volumeAdjustment: 0.8,
      prosodyMarkers: ['<prosody rate="medium" pitch="+3st">', '</prosody>']
    }],
    ['sad', {
      emotion: 'sad',
      pitchAdjustment: -2.8,
      speedAdjustment: 0.8,
      volumeAdjustment: 0.6,
      prosodyMarkers: ['<prosody rate="slow" pitch="-3st">', '</prosody>']
    }],
    ['excited', {
      emotion: 'excited',
      pitchAdjustment: 5.2,
      speedAdjustment: 1.3,
      volumeAdjustment: 0.9,
      prosodyMarkers: ['<prosody rate="fast" pitch="+5st">', '</prosody>']
    }],
    ['angry', {
      emotion: 'angry',
      pitchAdjustment: 1.5,
      speedAdjustment: 1.2,
      volumeAdjustment: 0.9,
      prosodyMarkers: ['<prosody rate="medium" pitch="+2st" volume="loud">', '</prosody>']
    }],
    ['neutral', {
      emotion: 'neutral',
      pitchAdjustment: 0,
      speedAdjustment: 1.0,
      volumeAdjustment: 0.7,
      prosodyMarkers: ['<prosody rate="medium">', '</prosody>']
    }],
    ['calm', {
      emotion: 'calm',
      pitchAdjustment: -1.2,
      speedAdjustment: 0.9,
      volumeAdjustment: 0.6,
      prosodyMarkers: ['<prosody rate="slow" pitch="-1st">', '</prosody>']
    }],
    ['surprised', {
      emotion: 'surprised',
      pitchAdjustment: 4.8,
      speedAdjustment: 1.1,
      volumeAdjustment: 0.8,
      prosodyMarkers: ['<prosody rate="medium" pitch="+5st">', '</prosody>']
    }],
    ['fearful', {
      emotion: 'fearful',
      pitchAdjustment: 2.3,
      speedAdjustment: 1.1,
      volumeAdjustment: 0.5,
      prosodyMarkers: ['<prosody rate="medium" pitch="+2st" volume="soft">', '</prosody>']
    }]
  ]);

  constructor() {
    this.googleStorage = new GoogleCloudStorageManager();
    this.ttsService = new TextToSpeechSynthesizer();
    this.emotionDetector = new EmotionDetector();
    this.initializeVoiceProfiles();
  }

  private initializeVoiceProfiles(): void {
    // Female voices
    this.voiceProfiles.set('female-en-1', {
      id: 'female-en-1',
      name: 'Emma',
      gender: 'female',
      language: 'en-US',
      accent: 'american',
      emotionCapabilities: ['happy', 'sad', 'excited', 'neutral', 'calm'],
      pitchRange: { min: -15, max: 20 },
      speedRange: { min: 0.5, max: 3.0 },
      waveformSignature: 'fem_en_us_emma_v1',
      prosodyFeatures: {
        naturalness: 0.92,
        expressiveness: 0.88,
        clarity: 0.95,
        warmth: 0.85
      }
    });

    this.voiceProfiles.set('female-en-2', {
      id: 'female-en-2',
      name: 'Sophia',
      gender: 'female',
      language: 'en-US',
      accent: 'british',
      emotionCapabilities: ['happy', 'sad', 'excited', 'neutral', 'calm', 'surprised'],
      pitchRange: { min: -18, max: 22 },
      speedRange: { min: 0.4, max: 3.5 },
      waveformSignature: 'fem_en_gb_sophia_v1',
      prosodyFeatures: {
        naturalness: 0.94,
        expressiveness: 0.91,
        clarity: 0.96,
        warmth: 0.88
      }
    });

    // Male voices
    this.voiceProfiles.set('male-en-1', {
      id: 'male-en-1',
      name: 'David',
      gender: 'male',
      language: 'en-US',
      accent: 'american',
      emotionCapabilities: ['happy', 'sad', 'angry', 'neutral', 'calm', 'excited'],
      pitchRange: { min: -20, max: 15 },
      speedRange: { min: 0.6, max: 2.8 },
      waveformSignature: 'male_en_us_david_v1',
      prosodyFeatures: {
        naturalness: 0.89,
        expressiveness: 0.85,
        clarity: 0.93,
        warmth: 0.82
      }
    });

    this.voiceProfiles.set('male-en-2', {
      id: 'male-en-2',
      name: 'James',
      gender: 'male',
      language: 'en-US',
      accent: 'australian',
      emotionCapabilities: ['happy', 'sad', 'angry', 'neutral', 'calm', 'surprised', 'fearful'],
      pitchRange: { min: -22, max: 18 },
      speedRange: { min: 0.5, max: 3.2 },
      waveformSignature: 'male_en_au_james_v1',
      prosodyFeatures: {
        naturalness: 0.91,
        expressiveness: 0.87,
        clarity: 0.94,
        warmth: 0.86
      }
    });

    // Additional diverse voices
    this.addMultilingualVoices();
  }

  private addMultilingualVoices(): void {
    // Spanish voices
    this.voiceProfiles.set('female-es-1', {
      id: 'female-es-1',
      name: 'Isabella',
      gender: 'female',
      language: 'es-ES',
      accent: 'spanish',
      emotionCapabilities: ['happy', 'sad', 'excited', 'neutral', 'calm', 'angry'],
      pitchRange: { min: -16, max: 19 },
      speedRange: { min: 0.6, max: 2.9 },
      waveformSignature: 'fem_es_es_isabella_v1',
      prosodyFeatures: { naturalness: 0.90, expressiveness: 0.89, clarity: 0.92, warmth: 0.87 }
    });

    // French voices
    this.voiceProfiles.set('female-fr-1', {
      id: 'female-fr-1',
      name: 'Amélie',
      gender: 'female',
      language: 'fr-FR',
      accent: 'parisian',
      emotionCapabilities: ['happy', 'sad', 'neutral', 'calm', 'surprised'],
      pitchRange: { min: -14, max: 21 },
      speedRange: { min: 0.7, max: 2.7 },
      waveformSignature: 'fem_fr_fr_amelie_v1',
      prosodyFeatures: { naturalness: 0.93, expressiveness: 0.90, clarity: 0.94, warmth: 0.89 }
    });
  }

  async getAllVoices(): Promise<VoiceProfile[]> {
    return Array.from(this.voiceProfiles.values());
  }

  async getVoicesByGender(gender: 'male' | 'female' | 'neutral'): Promise<VoiceProfile[]> {
    return Array.from(this.voiceProfiles.values()).filter(voice => voice.gender === gender);
  }

  async getVoicesByLanguage(language: string): Promise<VoiceProfile[]> {
    return Array.from(this.voiceProfiles.values()).filter(voice => voice.language === language);
  }

  async getVoicesByEmotion(emotion: string): Promise<VoiceProfile[]> {
    return Array.from(this.voiceProfiles.values()).filter(voice => 
      voice.emotionCapabilities.includes(emotion)
    );
  }

  async analyzeVoiceCompatibility(text: string, targetEmotion: string): Promise<{
    recommendedVoices: VoiceProfile[];
    compatibilityScores: Map<string, number>;
  }> {
    const emotionMapping = this.emotionMappings.get(targetEmotion);
    if (!emotionMapping) {
      throw new Error(`Unsupported emotion: ${targetEmotion}`);
    }

    const compatibleVoices = await this.getVoicesByEmotion(targetEmotion);
    const compatibilityScores = new Map<string, number>();

    for (const voice of compatibleVoices) {
      let score = 0.5; // Base compatibility

      // Factor in prosody features
      if (targetEmotion === 'happy' || targetEmotion === 'excited') {
        score += voice.prosodyFeatures.expressiveness * 0.3;
        score += voice.prosodyFeatures.warmth * 0.2;
      } else if (targetEmotion === 'sad' || targetEmotion === 'calm') {
        score += voice.prosodyFeatures.naturalness * 0.3;
        score += (1 - voice.prosodyFeatures.expressiveness) * 0.2;
      }

      // Factor in pitch range compatibility
      const requiredPitchRange = Math.abs(emotionMapping.pitchAdjustment);
      if (voice.pitchRange.max >= requiredPitchRange && voice.pitchRange.min <= -requiredPitchRange) {
        score += 0.2;
      }

      compatibilityScores.set(voice.id, Math.min(score, 1.0));
    }

    const recommendedVoices = compatibleVoices
      .sort((a, b) => (compatibilityScores.get(b.id) || 0) - (compatibilityScores.get(a.id) || 0))
      .slice(0, 5);

    return { recommendedVoices, compatibilityScores };
  }

  async synthesizeWithEmotionPreservation(
    text: string,
    voiceId: string,
    originalEmotion: string,
    settings: Partial<VoiceSettings> = {}
  ): Promise<{ audioUrl: string; waveformData: number[]; emotionMetrics: any }> {
    const voice = this.voiceProfiles.get(voiceId);
    if (!voice) {
      throw new Error(`Voice not found: ${voiceId}`);
    }

    const emotionMapping = this.emotionMappings.get(originalEmotion);
    if (!emotionMapping) {
      throw new Error(`Unsupported emotion: ${originalEmotion}`);
    }

    // Calculate adjusted settings based on emotion and user preferences
    const adjustedSettings: VoiceSettings = {
      pitch: (settings.pitch || 0) + emotionMapping.pitchAdjustment,
      speed: (settings.speed || 1.0) * emotionMapping.speedAdjustment,
      volume: settings.volume || emotionMapping.volumeAdjustment,
      energy: settings.energy || emotionMapping.volumeAdjustment,
      emotion: originalEmotion,
      emotionIntensity: settings.emotionIntensity || 0.7,
      breathiness: settings.breathiness || 0.0,
      roughness: settings.roughness || 0.0
    };

    // Apply prosody markers for emotion preservation
    const prosodyText = this.applyProsodyMarkers(text, emotionMapping, adjustedSettings);

    // Synthesize speech with Google Cloud Text-to-Speech
    const audioUrl = await this.ttsService.synthesizeSpeech(prosodyText, voiceId, adjustedSettings);

    // Generate waveform data for consistency preservation
    const waveformData = await this.generateWaveformData(audioUrl);

    // Calculate emotion preservation metrics
    const emotionMetrics = {
      originalEmotion,
      preservationScore: this.calculateEmotionPreservationScore(adjustedSettings, emotionMapping),
      waveformConsistency: this.calculateWaveformConsistency(waveformData, voice.waveformSignature),
      prosodyAccuracy: 0.85 // Placeholder - would be calculated from audio analysis
    };

    return { audioUrl, waveformData, emotionMetrics };
  }

  private applyProsodyMarkers(text: string, emotionMapping: EmotionMapping, settings: VoiceSettings): string {
    const [openTag, closeTag] = emotionMapping.prosodyMarkers;
    
    // Enhanced prosody with additional parameters
    const enhancedOpenTag = openTag.replace(
      '>',
      ` volume="${this.volumeToSSMLLevel(settings.volume)}" pitch="${settings.pitch >= 0 ? '+' : ''}${settings.pitch}st" rate="${settings.speed}">`
    );

    return `${enhancedOpenTag}${text}${closeTag}`;
  }

  private volumeToSSMLLevel(volume: number): string {
    if (volume <= 0.2) return 'x-soft';
    if (volume <= 0.4) return 'soft';
    if (volume <= 0.6) return 'medium';
    if (volume <= 0.8) return 'loud';
    return 'x-loud';
  }

  private calculateEmotionPreservationScore(settings: VoiceSettings, emotionMapping: EmotionMapping): number {
    let score = 1.0;
    
    // Penalize deviations from optimal emotion settings
    const pitchDiff = Math.abs(settings.pitch - emotionMapping.pitchAdjustment);
    const speedDiff = Math.abs(settings.speed - emotionMapping.speedAdjustment);
    
    score -= (pitchDiff / 20) * 0.3; // Pitch deviation penalty
    score -= (speedDiff / 2) * 0.2;  // Speed deviation penalty
    
    return Math.max(score, 0.0);
  }

  private calculateWaveformConsistency(waveformData: number[], signature: string): number {
    // Placeholder implementation - would analyze waveform patterns
    // against the voice signature for consistency scoring
    return 0.82;
  }

  private async generateWaveformData(audioUrl: string): Promise<number[]> {
    // Placeholder implementation - would extract actual waveform data from audio
    // In a real implementation, this would use audio analysis libraries
    return Array.from({ length: 1000 }, (_, i) => Math.sin(i * 0.01) * Math.random());
  }

  async cloneVoice(
    userId: string,
    name: string,
    sourceAudioUrl: string,
    emotionCapabilities: string[] = ['neutral']
  ): Promise<VoiceClone> {
    // Create voice clone record
    const voiceClone = await storage.createVoiceClone({
      userId,
      name,
      sourceAudioUrl,
      emotionCapabilities,
      cloneQuality: 'standard',
      trainingStatus: 'pending',
      isPublic: false,
      voiceModelData: {}
    });

    // Start voice training process (would be implemented with ML pipeline)
    this.startVoiceTraining(voiceClone.id, sourceAudioUrl);

    return voiceClone;
  }

  private async startVoiceTraining(voiceCloneId: string, sourceAudioUrl: string): Promise<void> {
    // Placeholder for voice training pipeline
    // In production, this would integrate with ML training services
    console.log(`Starting voice training for clone: ${voiceCloneId}`);
    
    // Update status after "training"
    setTimeout(async () => {
      await storage.updateVoiceClone(voiceCloneId, {
        trainingStatus: 'completed',
        voiceModelData: { trainedAt: new Date(), modelVersion: '1.0' }
      });
    }, 5000);
  }

  async getOptimalVoiceForText(
    text: string,
    language: string,
    targetEmotion: string,
    userPreferences: { gender?: 'male' | 'female'; accent?: string } = {}
  ): Promise<VoiceProfile> {
    let candidates = await this.getVoicesByLanguage(language);
    
    // Filter by emotion capability
    candidates = candidates.filter(voice => voice.emotionCapabilities.includes(targetEmotion));
    
    // Apply user preferences
    if (userPreferences.gender) {
      candidates = candidates.filter(voice => voice.gender === userPreferences.gender);
    }
    
    if (userPreferences.accent) {
      candidates = candidates.filter(voice => voice.accent === userPreferences.accent);
    }

    if (candidates.length === 0) {
      throw new Error('No suitable voice found for the specified criteria');
    }

    // Score and rank candidates
    const { recommendedVoices } = await this.analyzeVoiceCompatibility(text, targetEmotion);
    
    // Return the best match that's also in our filtered candidates
    for (const recommended of recommendedVoices) {
      const match = candidates.find(c => c.id === recommended.id);
      if (match) return match;
    }

    return candidates[0]; // Fallback to first available
  }
}

export const voiceManagementEngine = new VoiceManagementEngine();