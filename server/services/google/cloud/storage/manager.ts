import { Storage } from '@google-cloud/storage';

export class GoogleCloudStorageManager {
  private storage: Storage;
  private bucketName: string;

  constructor() {
    this.storage = new Storage({
      projectId: process.env.GOOGLE_CLOUD_PROJECT_ID,
      keyFilename: process.env.GOOGLE_CLOUD_KEY_FILE,
    });
    this.bucketName = process.env.GOOGLE_CLOUD_STORAGE_BUCKET || 'voicecraft-videos';
  }

  async uploadVideo(buffer: Buffer, fileName: string): Promise<string> {
    try {
      const bucket = this.storage.bucket(this.bucketName);
      const file = bucket.file(fileName);
      
      await file.save(buffer, {
        metadata: {
          contentType: 'video/mp4',
        },
      });

      // Make file publicly readable
      await file.makePublic();
      
      return `https://storage.googleapis.com/${this.bucketName}/${fileName}`;
    } catch (error) {
      console.error('Error uploading video:', error);
      throw new Error('Failed to upload video to Google Cloud Storage');
    }
  }

  async uploadAudio(buffer: Buffer, fileName: string): Promise<string> {
    try {
      const bucket = this.storage.bucket(this.bucketName);
      const file = bucket.file(fileName);
      
      await file.save(buffer, {
        metadata: {
          contentType: 'audio/mp3',
        },
      });

      await file.makePublic();
      
      return `https://storage.googleapis.com/${this.bucketName}/${fileName}`;
    } catch (error) {
      console.error('Error uploading audio:', error);
      throw new Error('Failed to upload audio to Google Cloud Storage');
    }
  }

  async deleteFile(fileName: string): Promise<boolean> {
    try {
      const bucket = this.storage.bucket(this.bucketName);
      const file = bucket.file(fileName);
      
      await file.delete();
      return true;
    } catch (error) {
      console.error('Error deleting file:', error);
      return false;
    }
  }
}
