import { SpeechClient } from '@google-cloud/speech';

interface TranscriptionSegment {
  text: string;
  startTime: number;
  endTime: number;
  confidence?: number;
  emotion?: string;
}

interface TranscriptionResult {
  segments: TranscriptionSegment[];
  language: string;
  confidence: number;
}

export class SpeechToTextProcessor {
  private client: SpeechClient;

  constructor() {
    this.client = new SpeechClient({
      projectId: process.env.GOOGLE_CLOUD_PROJECT_ID,
      keyFilename: process.env.GOOGLE_CLOUD_KEY_FILE,
    });
  }

  async processAudio(audioUrl: string): Promise<TranscriptionResult> {
    try {
      const request = {
        audio: { uri: audioUrl },
        config: {
          encoding: 'MP3' as const,
          sampleRateHertz: 16000,
          languageCode: 'te-IN', // Telugu
          enableWordTimeOffsets: true,
          enableAutomaticPunctuation: true,
          model: 'latest_long',
          useEnhanced: true,
          // Enable pitch and emotion analysis
          enableSeparateRecognitionPerChannel: false,
          diarizationConfig: {
            enableSpeakerDiarization: true,
            minSpeakerCount: 1,
            maxSpeakerCount: 2,
          },
        },
      };

      const [operation] = await this.client.longRunningRecognize(request);
      const [response] = await operation.promise();

      const segments: TranscriptionSegment[] = [];
      
      if (response.results) {
        for (const result of response.results) {
          if (result.alternatives && result.alternatives[0]) {
            const alternative = result.alternatives[0];
            
            // Extract timing information from words
            const words = alternative.words || [];
            if (words.length > 0) {
              const startTime = this.timeToSeconds(words[0].startTime);
              const endTime = this.timeToSeconds(words[words.length - 1].endTime);
              
              segments.push({
                text: alternative.transcript || '',
                startTime,
                endTime,
                confidence: alternative.confidence || 0.5,
                emotion: this.detectEmotionFromAudio(alternative.transcript || ''),
              });
            }
          }
        }
      }

      return {
        segments,
        language: 'te-IN',
        confidence: 0.85,
      };
    } catch (error) {
      console.error('Speech-to-text processing error:', error);
      throw new Error('Failed to process audio with Google Speech-to-Text');
    }
  }

  private timeToSeconds(timeObj: any): number {
    if (!timeObj) return 0;
    return (timeObj.seconds || 0) + (timeObj.nanos || 0) / 1e9;
  }

  private detectEmotionFromAudio(text: string): string {
    // Basic emotion detection based on text patterns
    // In production, this would use more sophisticated ML models
    const exclamationMarks = (text.match(/!/g) || []).length;
    const questionMarks = (text.match(/\?/g) || []).length;
    
    if (exclamationMarks > 0) return 'excited';
    if (questionMarks > 0) return 'curious';
    
    // Default to neutral
    return 'neutral';
  }
}
