import { TextToSpeechClient } from '@google-cloud/text-to-speech';

interface ProsodySettings {
  pitch: number;
  speed: number;
  energy: number;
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

  async getAvailableVoices(languageCode: string = 'en-US'): Promise<Array<{name: string, gender: string}>> {
    try {
      const [response] = await this.client.listVoices({
        languageCode,
      });

      return response.voices?.map(voice => ({
        name: voice.name || '',
        gender: voice.ssmlGender ? voice.ssmlGender.toString().toLowerCase() : 'neutral',
      })) || [];
    } catch (error) {
      console.error('Get voices error:', error);
      throw new Error('Failed to get available voices');
    }
  }
}
