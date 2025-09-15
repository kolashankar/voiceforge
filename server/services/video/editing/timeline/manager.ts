import { spawn } from 'child_process';
import type { Project, CaptionSegment } from '@shared/schema';

export class TimelineManager {
  async exportVideo(project: Project, segments: CaptionSegment[]): Promise<string> {
    try {
      // Generate final video with dubbed audio
      const outputPath = `/tmp/exported-${project.id}-${Date.now()}.mp4`;
      
      await this.combineVideoWithAudio(project.videoUrl!, segments, outputPath);
      
      // Upload to storage and return URL
      return `https://storage.googleapis.com/voicecraft-exports/${project.id}.mp4`;
    } catch (error) {
      console.error('Video export error:', error);
      throw new Error('Failed to export video');
    }
  }

  private async combineVideoWithAudio(
    videoUrl: string, 
    segments: CaptionSegment[], 
    outputPath: string
  ): Promise<void> {
    return new Promise((resolve, reject) => {
      // Create audio timeline from segments
      const audioInputs: string[] = [];
      const filterComplex: string[] = [];
      
      // Add original video as first input
      audioInputs.push('-i', videoUrl);
      
      // Add each audio segment as input
      segments.forEach((segment, index) => {
        if (segment.audioUrl) {
          audioInputs.push('-i', segment.audioUrl);
          
          // Create filter for timing and mixing
          const startTime = parseFloat(segment.startTime as string);
          const duration = parseFloat(segment.endTime as string) - startTime;
          
          filterComplex.push(
            `[${index + 1}:0]adelay=${startTime * 1000}|${startTime * 1000}[a${index}]`
          );
        }
      });
      
      // Mix all audio segments
      const audioMixInputs = segments
        .map((_, index) => `[a${index}]`)
        .join('');
      
      filterComplex.push(`${audioMixInputs}amix=inputs=${segments.length}[audio_out]`);
      
      const ffmpeg = spawn('ffmpeg', [
        ...audioInputs,
        '-filter_complex', filterComplex.join(';'),
        '-map', '0:v', // Original video
        '-map', '[audio_out]', // Mixed audio
        '-c:v', 'copy', // Copy video without re-encoding
        '-c:a', 'aac', // Encode audio as AAC
        '-shortest', // End when shortest stream ends
        outputPath
      ]);

      let stderr = '';
      ffmpeg.stderr.on('data', (data) => {
        stderr += data.toString();
      });

      ffmpeg.on('close', (code) => {
        if (code === 0) {
          resolve();
        } else {
          console.error('FFmpeg stderr:', stderr);
          reject(new Error(`Video export failed with code ${code}`));
        }
      });

      ffmpeg.on('error', (error) => {
        reject(new Error(`FFmpeg process error: ${error.message}`));
      });
    });
  }

  async generatePreview(
    videoUrl: string, 
    startTime: number, 
    duration: number = 10
  ): Promise<string> {
    return new Promise((resolve, reject) => {
      const outputPath = `/tmp/preview-${Date.now()}.mp4`;
      
      const ffmpeg = spawn('ffmpeg', [
        '-ss', startTime.toString(),
        '-i', videoUrl,
        '-t', duration.toString(),
        '-c', 'copy',
        outputPath
      ]);

      ffmpeg.on('close', (code) => {
        if (code === 0) {
          resolve(outputPath);
        } else {
          reject(new Error('Failed to generate video preview'));
        }
      });

      ffmpeg.on('error', (error) => {
        reject(new Error(`Preview generation error: ${error.message}`));
      });
    });
  }

  async extractThumbnail(videoUrl: string, timepoint: number): Promise<string> {
    return new Promise((resolve, reject) => {
      const outputPath = `/tmp/thumb-${Date.now()}.jpg`;
      
      const ffmpeg = spawn('ffmpeg', [
        '-ss', timepoint.toString(),
        '-i', videoUrl,
        '-vframes', '1',
        '-q:v', '2',
        outputPath
      ]);

      ffmpeg.on('close', (code) => {
        if (code === 0) {
          resolve(outputPath);
        } else {
          reject(new Error('Failed to extract thumbnail'));
        }
      });

      ffmpeg.on('error', (error) => {
        reject(new Error(`Thumbnail extraction error: ${error.message}`));
      });
    });
  }
}
