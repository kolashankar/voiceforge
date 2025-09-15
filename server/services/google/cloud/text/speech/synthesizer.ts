import { TextToSpeechClient } from '@google-cloud/text-to-speech';
// Import will be handled in methods to avoid circular dependency

interface ProsodySettings {
  pitch: number;
  speed: number;
  energy: number;
}

interface GoogleVoice {
  name: string;
  gender: string;
  languageCode: string;
  naturalSampleRateHertz: number;
}

export class TextToSpeechSynthesizer {
  private client: TextToSpeechClient;

  constructor() {
    this.client = new TextToSpeechClient({
      projectId: process.env.GOOGLE_CLOUD_PROJECT_ID,
      keyFilename: process.env.GOOGLE_CLOUD_KEY_FILE,
    });
  }

  async synthesizeSpeech(
    text: string, 
    voiceId: string, 
    prosodySettings: ProsodySettings
  ): Promise<string> {
    try {
      // Build SSML with emotion and prosody controls
      const ssmlText = this.buildSSML(text, prosodySettings);
      
      const request = {
        input: { ssml: ssmlText },
        voice: {
          name: voiceId,
          languageCode: 'en-US',
        },
        audioConfig: {
          audioEncoding: 'MP3' as const,
          speakingRate: prosodySettings.speed,
          pitch: this.convertPitchToSemitones(prosodySettings.pitch),
          volumeGainDb: this.convertEnergyToDecibels(prosodySettings.energy),
        },
      };

      const [response] = await this.client.synthesizeSpeech(request);
      
      if (response.audioContent) {
        // Upload audio to storage and return URL
        const audioBuffer = Buffer.from(response.audioContent as Uint8Array);
        const fileName = `synthesized/${Date.now()}-${Math.random().toString(36).substr(2, 9)}.mp3`;
        
        // In production, upload to Google Cloud Storage
        // For now, return a placeholder URL
        return `https://storage.googleapis.com/voicecraft-audio/${fileName}`;
      }
      
      throw new Error('No audio content generated');
    } catch (error) {
      console.error('Text-to-speech synthesis error:', error);
      throw new Error('Failed to synthesize speech');
    }
  }

  private buildSSML(text: string, prosody: ProsodySettings): string {
    const pitchValue = this.convertPitchToSSML(prosody.pitch);
    const rateValue = this.convertSpeedToSSML(prosody.speed);
    const volumeValue = this.convertEnergyToSSML(prosody.energy);

    return `
      <speak>
        <prosody rate="${rateValue}" pitch="${pitchValue}" volume="${volumeValue}">
          ${text}
        </prosody>
      </speak>
    `;
  }

  private convertPitchToSSML(pitch: number): string {
    // Convert 0.5-2.0 range to SSML pitch values
    if (pitch < 0.8) return 'x-low';
    if (pitch < 1.0) return 'low';
    if (pitch < 1.2) return 'medium';
    if (pitch < 1.5) return 'high';
    return 'x-high';
  }

  private convertSpeedToSSML(speed: number): string {
    // Convert 0.5-2.0 range to SSML rate values
    if (speed < 0.8) return 'x-slow';
    if (speed < 1.0) return 'slow';
    if (speed < 1.2) return 'medium';
    if (speed < 1.5) return 'fast';
    return 'x-fast';
  }

  private convertEnergyToSSML(energy: number): string {
    // Convert 0-100 range to SSML volume values
    if (energy < 20) return 'silent';
    if (energy < 40) return 'x-soft';
    if (energy < 60) return 'soft';
    if (energy < 80) return 'medium';
    if (energy < 90) return 'loud';
    return 'x-loud';
  }

  private convertPitchToSemitones(pitch: number): number {
    // Convert 0.5-2.0 range to semitones (-12 to +12)
    return Math.round((pitch - 1.0) * 12);
  }

  private convertEnergyToDecibels(energy: number): number {
    // Convert 0-100 range to decibels (-96 to +16)
    return Math.round((energy / 100) * 112 - 96);
  }

  async getAvailableVoices(languageCode?: string): Promise<GoogleVoice[]> {
    try {
      const [response] = await this.client.listVoices({
        languageCode,
      });

      return response.voices?.map(voice => ({
        name: voice.name || '',
        gender: voice.ssmlGender ? voice.ssmlGender.toString().toLowerCase() : 'neutral',
        languageCode: voice.languageCodes?.[0] || languageCode || 'en-US',
        naturalSampleRateHertz: voice.naturalSampleRateHertz || 22050,
      })) || [];
    } catch (error) {
      console.error('Get voices error:', error);
      throw new Error('Failed to get available voices');
    }
  }

  async populateVoicesDatabase(): Promise<number> {
    try {
      console.log('Starting voice population from Google Cloud...');
      
      // Dynamic import to avoid circular dependency
      const { storage } = await import('../../../storage');
      
      // Get all voices without language filter to get the complete list
      const allVoices = await this.getAvailableVoices();
      console.log(`Found ${allVoices.length} voices from Google Cloud`);
      
      let insertedCount = 0;
      
      for (const googleVoice of allVoices) {
        try {
          // Extract language and accent from voice name and language code
          const { language, accent, voiceType, emotionCapabilities } = this.analyzeVoiceName(googleVoice);
          
          // Check if voice already exists
          const existingVoice = await storage.getVoiceByGoogleId(googleVoice.name);
          
          if (!existingVoice) {
            await storage.createVoice({
              name: this.formatVoiceName(googleVoice.name),
              gender: googleVoice.gender,
              language: language,
              accent: accent,
              description: `${language} voice with ${googleVoice.gender} characteristics`,
              googleVoiceId: googleVoice.name,
              isActive: true,
              voiceType: voiceType,
              emotionCapabilities: emotionCapabilities,
              pitchRange: { min: -20, max: 20 },
              speedRange: { min: 0.25, max: 4.0 },
              waveformSignature: this.generateWaveformSignature(googleVoice),
              prosodyFeatures: {
                naturalPitch: this.calculateNaturalPitch(googleVoice),
                toneRange: this.calculateToneRange(googleVoice),
                expressiveness: this.calculateExpressiveness(googleVoice),
                clarity: this.calculateClarity(googleVoice)
              }
            });
            insertedCount++;
          }
        } catch (voiceError) {
          console.error(`Error processing voice ${googleVoice.name}:`, voiceError);
        }
      }
      
      console.log(`Successfully populated ${insertedCount} new voices into database`);
      return insertedCount;
    } catch (error) {
      console.error('Voice population error:', error);
      throw new Error('Failed to populate voices database');
    }
  }
  
  private analyzeVoiceName(googleVoice: GoogleVoice): {
    language: string;
    accent: string;
    voiceType: string;
    emotionCapabilities: string[];
  } {
    const name = googleVoice.name;
    const languageCode = googleVoice.languageCode;
    
    // Extract language from language code
    const language = languageCode.split('-')[0];
    const region = languageCode.split('-')[1] || 'US';
    
    // Determine voice type based on naming patterns
    let voiceType = 'standard';
    let emotionCapabilities = ['neutral'];
    
    if (name.includes('Neural')) {
      voiceType = 'neural';
      emotionCapabilities = ['neutral', 'happy', 'sad', 'angry', 'excited'];
    } else if (name.includes('Wavenet')) {
      voiceType = 'premium';
      emotionCapabilities = ['neutral', 'happy', 'sad'];
    } else if (name.includes('Journey')) {
      voiceType = 'journey';
      emotionCapabilities = ['neutral', 'happy', 'excited', 'professional'];
    }
    
    // Determine accent from region
    const accentMap: Record<string, string> = {
      'US': 'American',
      'GB': 'British',
      'AU': 'Australian',
      'CA': 'Canadian',
      'IN': 'Indian',
      'IE': 'Irish',
      'ZA': 'South African'
    };
    
    const accent = accentMap[region] || region;
    
    return { language, accent, voiceType, emotionCapabilities };
  }
  
  private formatVoiceName(googleVoiceName: string): string {
    // Convert from 'en-US-Neural2-A' to 'Neural A (US English)'
    const parts = googleVoiceName.split('-');
    if (parts.length >= 3) {
      const language = parts[0];
      const region = parts[1];
      const voiceId = parts.slice(2).join(' ');
      
      const languageNames: Record<string, string> = {
        'en': 'English',
        'es': 'Spanish',
        'fr': 'French',
        'de': 'German',
        'it': 'Italian',
        'pt': 'Portuguese',
        'ru': 'Russian',
        'ja': 'Japanese',
        'ko': 'Korean',
        'zh': 'Chinese',
        'ar': 'Arabic',
        'hi': 'Hindi',
        'nl': 'Dutch',
        'sv': 'Swedish',
        'no': 'Norwegian',
        'da': 'Danish',
        'fi': 'Finnish',
        'pl': 'Polish',
        'tr': 'Turkish',
        'th': 'Thai',
        'vi': 'Vietnamese'
      };
      
      const fullLanguage = languageNames[language] || language;
      return `${voiceId} (${region} ${fullLanguage})`;
    }
    
    return googleVoiceName;
  }
  
  private generateWaveformSignature(googleVoice: GoogleVoice): string {
    // Generate a unique signature based on voice characteristics
    const data = `${googleVoice.name}-${googleVoice.gender}-${googleVoice.naturalSampleRateHertz}`;
    return Buffer.from(data).toString('base64').substring(0, 32);
  }
  
  private calculateNaturalPitch(googleVoice: GoogleVoice): number {
    // Calculate natural pitch based on gender and voice characteristics
    const basePitch = googleVoice.gender === 'female' ? 220 : 
                     googleVoice.gender === 'male' ? 120 : 170;
    
    // Add variation based on voice name
    const variation = googleVoice.name.length % 40;
    return basePitch + variation;
  }
  
  private calculateToneRange(googleVoice: GoogleVoice): number {
    // Calculate tone range based on voice type
    if (googleVoice.name.includes('Neural')) return 100;
    if (googleVoice.name.includes('Wavenet')) return 80;
    return 60;
  }
  
  private calculateExpressiveness(googleVoice: GoogleVoice): number {
    // Calculate expressiveness score
    if (googleVoice.name.includes('Neural')) return 95;
    if (googleVoice.name.includes('Wavenet')) return 85;
    if (googleVoice.name.includes('Journey')) return 90;
    return 70;
  }
  
  private calculateClarity(googleVoice: GoogleVoice): number {
    // Calculate clarity score based on sample rate and voice type
    const sampleRateScore = Math.min(googleVoice.naturalSampleRateHertz / 24000 * 50, 50);
    const voiceTypeScore = googleVoice.name.includes('Neural') ? 45 : 
                          googleVoice.name.includes('Wavenet') ? 40 : 35;
    
    return Math.min(sampleRateScore + voiceTypeScore, 100);
  }
}
