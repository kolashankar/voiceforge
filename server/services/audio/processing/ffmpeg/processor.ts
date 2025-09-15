import { spawn } from 'child_process';
import path from 'path';

export class FFmpegProcessor {
  async extractAudio(videoUrl: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const outputPath = `/tmp/audio-${Date.now()}.wav`;
      
      const ffmpeg = spawn('ffmpeg', [
        '-i', videoUrl,
        '-vn', // No video
        '-acodec', 'pcm_s16le',
        '-ar', '16000', // 16kHz sample rate
        '-ac', '1', // Mono
        outputPath
      ]);

      ffmpeg.on('close', (code) => {
        if (code === 0) {
          resolve(outputPath);
        } else {
          reject(new Error('Failed to extract audio from video'));
        }
      });

      ffmpeg.on('error', (error) => {
        reject(new Error(`FFmpeg error: ${error.message}`));
      });
    });
  }

  async adjustAudioPitch(inputPath: string, pitchFactor: number): Promise<string> {
    return new Promise((resolve, reject) => {
      const outputPath = `/tmp/pitched-${Date.now()}.wav`;
      
      const ffmpeg = spawn('ffmpeg', [
        '-i', inputPath,
        '-af', `asetrate=16000*${pitchFactor},aresample=16000`,
        outputPath
      ]);

      ffmpeg.on('close', (code) => {
        if (code === 0) {
          resolve(outputPath);
        } else {
          reject(new Error('Failed to adjust audio pitch'));
        }
      });

      ffmpeg.on('error', (error) => {
        reject(new Error(`FFmpeg pitch adjustment error: ${error.message}`));
      });
    });
  }

  async adjustAudioSpeed(inputPath: string, speedFactor: number): Promise<string> {
    return new Promise((resolve, reject) => {
      const outputPath = `/tmp/speed-${Date.now()}.wav`;
      
      const ffmpeg = spawn('ffmpeg', [
        '-i', inputPath,
        '-af', `atempo=${speedFactor}`,
        outputPath
      ]);

      ffmpeg.on('close', (code) => {
        if (code === 0) {
          resolve(outputPath);
        } else {
          reject(new Error('Failed to adjust audio speed'));
        }
      });

      ffmpeg.on('error', (error) => {
        reject(new Error(`FFmpeg speed adjustment error: ${error.message}`));
      });
    });
  }

  async mergeAudioSegments(audioSegments: Array<{path: string, startTime: number, endTime: number}>): Promise<string> {
    return new Promise((resolve, reject) => {
      const outputPath = `/tmp/merged-${Date.now()}.wav`;
      
      // Create filter complex for concatenating audio segments
      let filterComplex = '';
      let inputs: string[] = [];
      
      audioSegments.forEach((segment, index) => {
        inputs.push('-i', segment.path);
        filterComplex += `[${index}:0]`;
      });
      
      filterComplex += `concat=n=${audioSegments.length}:v=0:a=1[out]`;
      
      const ffmpeg = spawn('ffmpeg', [
        ...inputs,
        '-filter_complex', filterComplex,
        '-map', '[out]',
        outputPath
      ]);

      ffmpeg.on('close', (code) => {
        if (code === 0) {
          resolve(outputPath);
        } else {
          reject(new Error('Failed to merge audio segments'));
        }
      });

      ffmpeg.on('error', (error) => {
        reject(new Error(`FFmpeg merge error: ${error.message}`));
      });
    });
  }

  async normalizeAudio(inputPath: string): Promise<string> {
    return new Promise((resolve, reject) => {
      const outputPath = `/tmp/normalized-${Date.now()}.wav`;
      
      const ffmpeg = spawn('ffmpeg', [
        '-i', inputPath,
        '-af', 'dynaudnorm',
        outputPath
      ]);

      ffmpeg.on('close', (code) => {
        if (code === 0) {
          resolve(outputPath);
        } else {
          reject(new Error('Failed to normalize audio'));
        }
      });

      ffmpeg.on('error', (error) => {
        reject(new Error(`FFmpeg normalization error: ${error.message}`));
      });
    });
  }
}
