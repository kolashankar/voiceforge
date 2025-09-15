import { storage } from "../../storage";
import type { ProjectTemplate, InsertProjectTemplate } from "@shared/schema";

export interface TemplateData {
  defaultSettings: {
    sourceLanguage: string;
    targetLanguage: string;
    voicePreferences: {
      gender: 'male' | 'female' | 'any';
      accent?: string;
      emotionCapabilities: string[];
    };
    processingSettings: {
      emotionSensitivity: number;
      autoTrimSilence: boolean;
      enhanceAudio: boolean;
    };
  };
  captionStyling: {
    fontSize: number;
    fontFamily: string;
    fontColor: string;
    backgroundColor: string;
    position: 'bottom' | 'top' | 'center';
    animation: 'none' | 'fade' | 'slide' | 'typewriter';
  };
  videoSettings: {
    resolution: { width: number; height: number };
    aspectRatio: string;
    framerate: number;
    quality: string;
  };
}

export class TemplateManagementEngine {
  async createTemplate(
    userId: string,
    name: string,
    description: string,
    category: string,
    templateData: TemplateData,
    isPublic: boolean = false
  ): Promise<ProjectTemplate> {
    return await storage.createProjectTemplate({
      name,
      description,
      category,
      templateData,
      isPublic,
      userId
    });
  }

  async getTemplatesByCategory(category: string): Promise<ProjectTemplate[]> {
    return await storage.getProjectTemplatesByCategory(category);
  }

  async getPopularTemplates(limit: number = 10): Promise<ProjectTemplate[]> {
    return await storage.getPopularProjectTemplates(limit);
  }

  async applyTemplateToProject(templateId: string, projectId: string): Promise<void> {
    const template = await storage.getProjectTemplate(templateId);
    if (!template) {
      throw new Error('Template not found');
    }

    const templateData = template.templateData as TemplateData;
    
    // Update project with template settings
    await storage.updateProject(projectId, {
      sourceLanguage: templateData.defaultSettings.sourceLanguage,
      targetLanguage: templateData.defaultSettings.targetLanguage,
      settings: templateData
    });

    // Increment usage count
    await storage.updateProjectTemplate(templateId, {
      usageCount: template.usageCount + 1
    });
  }

  async getDefaultTemplates(): Promise<ProjectTemplate[]> {
    const defaultTemplates = [
      {
        name: 'Educational Content',
        description: 'Perfect for educational videos with clear narration',
        category: 'educational',
        templateData: this.getEducationalTemplate(),
        isPublic: true,
        userId: null
      },
      {
        name: 'Entertainment Video',
        description: 'Optimized for entertainment content with dynamic emotions',
        category: 'entertainment',
        templateData: this.getEntertainmentTemplate(),
        isPublic: true,
        userId: null
      },
      {
        name: 'Business Presentation',
        description: 'Professional template for business and corporate videos',
        category: 'business',
        templateData: this.getBusinessTemplate(),
        isPublic: true,
        userId: null
      }
    ];

    // Check if templates already exist, if not create them
    const existingTemplates = await storage.getAllProjectTemplates();
    if (existingTemplates.length === 0) {
      for (const template of defaultTemplates) {
        await storage.createProjectTemplate(template);
      }
    }

    return await storage.getAllProjectTemplates();
  }

  private getEducationalTemplate(): TemplateData {
    return {
      defaultSettings: {
        sourceLanguage: 'en-US',
        targetLanguage: 'en-US',
        voicePreferences: {
          gender: 'any',
          emotionCapabilities: ['calm', 'neutral', 'happy']
        },
        processingSettings: {
          emotionSensitivity: 0.6,
          autoTrimSilence: true,
          enhanceAudio: true
        }
      },
      captionStyling: {
        fontSize: 24,
        fontFamily: 'Arial',
        fontColor: '#FFFFFF',
        backgroundColor: '#000000',
        position: 'bottom',
        animation: 'fade'
      },
      videoSettings: {
        resolution: { width: 1920, height: 1080 },
        aspectRatio: '16:9',
        framerate: 30,
        quality: 'high'
      }
    };
  }

  private getEntertainmentTemplate(): TemplateData {
    return {
      defaultSettings: {
        sourceLanguage: 'en-US',
        targetLanguage: 'en-US',
        voicePreferences: {
          gender: 'any',
          emotionCapabilities: ['happy', 'excited', 'surprised', 'sad', 'angry']
        },
        processingSettings: {
          emotionSensitivity: 0.9,
          autoTrimSilence: false,
          enhanceAudio: true
        }
      },
      captionStyling: {
        fontSize: 28,
        fontFamily: 'Impact',
        fontColor: '#FFFF00',
        backgroundColor: '#000000',
        position: 'bottom',
        animation: 'typewriter'
      },
      videoSettings: {
        resolution: { width: 1920, height: 1080 },
        aspectRatio: '16:9',
        framerate: 60,
        quality: 'ultra'
      }
    };
  }

  private getBusinessTemplate(): TemplateData {
    return {
      defaultSettings: {
        sourceLanguage: 'en-US',
        targetLanguage: 'en-US',
        voicePreferences: {
          gender: 'any',
          emotionCapabilities: ['neutral', 'calm', 'confident']
        },
        processingSettings: {
          emotionSensitivity: 0.4,
          autoTrimSilence: true,
          enhanceAudio: true
        }
      },
      captionStyling: {
        fontSize: 22,
        fontFamily: 'Helvetica',
        fontColor: '#FFFFFF',
        backgroundColor: '#333333',
        position: 'bottom',
        animation: 'none'
      },
      videoSettings: {
        resolution: { width: 1920, height: 1080 },
        aspectRatio: '16:9',
        framerate: 30,
        quality: 'standard'
      }
    };
  }
}

export const templateManagementEngine = new TemplateManagementEngine();