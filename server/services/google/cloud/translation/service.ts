import { Translate } from '@google-cloud/translate/build/src/v2';

export class TranslationService {
  private translate: Translate;

  constructor() {
    this.translate = new Translate({
      projectId: process.env.GOOGLE_CLOUD_PROJECT_ID,
      keyFilename: process.env.GOOGLE_CLOUD_KEY_FILE,
    });
  }

  async detectLanguage(text: string): Promise<string> {
    try {
      const [detection] = await this.translate.detect(text);
      return Array.isArray(detection) ? detection[0].language : detection.language;
    } catch (error) {
      console.error('Language detection error:', error);
      throw new Error('Failed to detect language');
    }
  }

  async translateText(text: string, targetLanguage: string, sourceLanguage?: string): Promise<string> {
    try {
      const [translation] = await this.translate.translate(text, {
        from: sourceLanguage,
        to: targetLanguage,
      });
      
      return translation;
    } catch (error) {
      console.error('Translation error:', error);
      throw new Error('Failed to translate text');
    }
  }

  async translateBatch(texts: string[], targetLanguage: string, sourceLanguage?: string): Promise<string[]> {
    try {
      const [translations] = await this.translate.translate(texts, {
        from: sourceLanguage,
        to: targetLanguage,
      });
      
      return Array.isArray(translations) ? translations : [translations];
    } catch (error) {
      console.error('Batch translation error:', error);
      throw new Error('Failed to translate texts');
    }
  }

  async getSupportedLanguages(): Promise<Array<{code: string, name: string}>> {
    try {
      const [languages] = await this.translate.getLanguages();
      return languages.map(lang => ({
        code: lang.code,
        name: lang.name
      }));
    } catch (error) {
      console.error('Get languages error:', error);
      throw new Error('Failed to get supported languages');
    }
  }
}
