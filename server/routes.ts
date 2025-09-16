import type { Express } from "express";
import { createServer, type Server, type IncomingMessage } from "http";
import { WebSocketServer, WebSocket } from "ws";
import multer from "multer";
import Stripe from "stripe";
import { storage } from "./storage";
import { validateFirebaseToken, verifyFirebaseToken } from "./middleware/auth/firebase/validator";
import { requireAdmin, requireSuperAdmin, logAdminAction, type AdminRequest } from "./middleware/admin-auth";
import { GoogleCloudStorageManager } from "./services/google/cloud/storage/manager";
import { SpeechToTextProcessor } from "./services/google/cloud/speech/text/processor";
import { TranslationService } from "./services/google/cloud/translation/service";
import { TextToSpeechSynthesizer } from "./services/google/cloud/text/speech/synthesizer";
import { EmotionDetector } from "./services/audio/analysis/emotion/detector";
import { FFmpegProcessor } from "./services/audio/processing/ffmpeg/processor";
import { TimelineManager } from "./services/video/editing/timeline/manager";

// Initialize services
const googleStorage = new GoogleCloudStorageManager();
const speechProcessor = new SpeechToTextProcessor();
const translationService = new TranslationService();
const ttsService = new TextToSpeechSynthesizer();
const emotionDetector = new EmotionDetector();
const audioProcessor = new FFmpegProcessor();
const timelineManager = new TimelineManager();

// Configure multer for file uploads
const upload = multer({ 
  storage: multer.memoryStorage(),
  limits: { fileSize: 100 * 1024 * 1024 } // 100MB limit
});

// Initialize Stripe
let stripe: Stripe | null = null;
if (process.env.STRIPE_SECRET_KEY) {
  stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
    apiVersion: "2025-08-27.basil",
  });
}

export async function registerRoutes(app: Express): Promise<Server> {
  const httpServer = createServer(app);

  // WebSocket server for real-time updates
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' });
  
  wss.on('connection', (ws: WebSocket, req: IncomingMessage) => {
    console.log('WebSocket connection established');
    
    ws.on('message', (message: string) => {
      try {
        const data = JSON.parse(message.toString());
        // Handle WebSocket messages (project updates, processing status, etc.)
        console.log('WebSocket message:', data);
      } catch (error) {
        console.error('WebSocket message parse error:', error);
      }
    });

    ws.on('close', () => {
      console.log('WebSocket connection closed');
    });
  });

  // Auth routes
  app.post("/api/auth/login", async (req, res) => {
    try {
      const { firebaseToken } = req.body;
      const decodedToken = await verifyFirebaseToken(firebaseToken);
      
      let user = await storage.getUserByFirebaseUid(decodedToken.uid);
      
      if (!user) {
        user = await storage.createUser({
          email: decodedToken.email!,
          username: decodedToken.name || decodedToken.email!.split('@')[0],
          displayName: decodedToken.name,
          firebaseUid: decodedToken.uid,
          avatar: decodedToken.picture,
        });
      }

      res.json({ user });
    } catch (error: any) {
      res.status(401).json({ error: error.message });
    }
  });

  app.get("/api/auth/user", validateFirebaseToken, async (req, res) => {
    res.json({ user: req.user });
  });

  // Project routes
  app.get("/api/projects", validateFirebaseToken, async (req, res) => {
    try {
      const projects = await storage.getProjectsByUser(req.user!.id);
      res.json({ projects });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/projects", validateFirebaseToken, async (req, res) => {
    try {
      const project = await storage.createProject({
        ...req.body,
        userId: req.user!.id,
      });
      res.json({ project });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/projects/:id", validateFirebaseToken, async (req, res) => {
    try {
      const project = await storage.getProject(req.params.id);
      if (!project || project.userId !== req.user!.id) {
        return res.status(404).json({ error: "Project not found" });
      }
      res.json({ project });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.put("/api/projects/:id", validateFirebaseToken, async (req, res) => {
    try {
      const project = await storage.getProject(req.params.id);
      if (!project || project.userId !== req.user!.id) {
        return res.status(404).json({ error: "Project not found" });
      }
      
      const updatedProject = await storage.updateProject(req.params.id, req.body);
      res.json({ project: updatedProject });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Video upload and processing
  app.post("/api/projects/:id/upload", validateFirebaseToken, upload.single('video'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "No video file provided" });
      }

      const project = await storage.getProject(req.params.id);
      if (!project || project.userId !== req.user!.id) {
        return res.status(404).json({ error: "Project not found" });
      }

      // Upload video to Google Cloud Storage
      const videoUrl = await googleStorage.uploadVideo(req.file.buffer, `${project.id}/original.${req.file.mimetype.split('/')[1]}`);
      
      // Update project with video URL
      await storage.updateProject(req.params.id, { 
        videoUrl,
        status: 'processing'
      });

      // Start processing pipeline
      await startProcessingPipeline(req.params.id, videoUrl, wss);

      res.json({ videoUrl, message: "Video uploaded and processing started" });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Caption segments with advanced editing features
  app.get("/api/projects/:id/captions", validateFirebaseToken, async (req, res) => {
    try {
      const project = await storage.getProject(req.params.id);
      if (!project || project.userId !== req.user!.id) {
        return res.status(404).json({ error: "Project not found" });
      }

      const segments = await storage.getCaptionSegmentsByProject(req.params.id);
      
      // Enhance segments with waveform and emotion data
      const enhancedSegments = await Promise.all(segments.map(async (segment) => {
        const waveform = await storage.getAudioWaveformBySegment(segment.id);
        const emotionAnalytics = await storage.getEmotionAnalyticsBySegment(segment.id);
        
        return {
          ...segment,
          waveformData: waveform,
          emotionAnalytics: emotionAnalytics
        };
      }));
      
      res.json({ segments: enhancedSegments });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/captions/:id", validateFirebaseToken, async (req, res) => {
    try {
      const segment = await storage.getCaptionSegment(req.params.id);
      if (!segment) {
        return res.status(404).json({ error: "Caption segment not found" });
      }
      
      // Check if user owns the project
      const project = await storage.getProject(segment.projectId);
      if (!project || project.userId !== req.user!.id) {
        return res.status(403).json({ error: "Access denied" });
      }
      
      res.json({ segment });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.put("/api/captions/:id", validateFirebaseToken, async (req, res) => {
    try {
      // Verify ownership
      const existingSegment = await storage.getCaptionSegment(req.params.id);
      if (!existingSegment) {
        return res.status(404).json({ error: "Caption segment not found" });
      }
      
      const project = await storage.getProject(existingSegment.projectId);
      if (!project || project.userId !== req.user!.id) {
        return res.status(403).json({ error: "Access denied" });
      }
      
      const segment = await storage.updateCaptionSegment(req.params.id, req.body);
      
      // Create usage event
      await storage.createUsageEvent({
        userId: req.user!.id,
        projectId: project.id,
        eventType: 'caption_edit',
        resourceType: 'caption_segment',
        resourceId: req.params.id,
        creditsUsed: 0,
        details: { editType: 'text_update' }
      });
      
      res.json({ segment });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });
  
  app.delete("/api/captions/:id", validateFirebaseToken, async (req, res) => {
    try {
      const segment = await storage.getCaptionSegment(req.params.id);
      if (!segment) {
        return res.status(404).json({ error: "Caption segment not found" });
      }
      
      const project = await storage.getProject(segment.projectId);
      if (!project || project.userId !== req.user!.id) {
        return res.status(403).json({ error: "Access denied" });
      }
      
      const deleted = await storage.deleteCaptionSegment(req.params.id);
      res.json({ deleted, id: req.params.id });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });
  
  // Advanced caption editing features
  app.post("/api/captions/:id/split", validateFirebaseToken, async (req, res) => {
    try {
      const { splitTime } = req.body;
      const segment = await storage.getCaptionSegment(req.params.id);
      if (!segment) {
        return res.status(404).json({ error: "Caption segment not found" });
      }
      
      const project = await storage.getProject(segment.projectId);
      if (!project || project.userId !== req.user!.id) {
        return res.status(403).json({ error: "Access denied" });
      }
      
      // Create two new segments
      const firstSegment = await storage.createCaptionSegment({
        projectId: segment.projectId,
        startTime: segment.startTime,
        endTime: splitTime,
        originalText: segment.originalText.substring(0, Math.floor(segment.originalText.length / 2)),
        translatedText: segment.translatedText?.substring(0, Math.floor((segment.translatedText?.length || 0) / 2)),
        emotionType: segment.emotionType,
        emotionConfidence: segment.emotionConfidence,
        voiceId: segment.voiceId,
        voiceName: segment.voiceName,
        prosodySettings: segment.prosodySettings as any
      });
      
      const secondSegment = await storage.createCaptionSegment({
        projectId: segment.projectId,
        startTime: splitTime,
        endTime: segment.endTime,
        originalText: segment.originalText.substring(Math.floor(segment.originalText.length / 2)),
        translatedText: segment.translatedText?.substring(Math.floor((segment.translatedText?.length || 0) / 2)),
        emotionType: segment.emotionType,
        emotionConfidence: segment.emotionConfidence,
        voiceId: segment.voiceId,
        voiceName: segment.voiceName,
        prosodySettings: segment.prosodySettings as any
      });
      
      // Delete original segment
      await storage.deleteCaptionSegment(req.params.id);
      
      res.json({ 
        segments: [firstSegment, secondSegment],
        message: "Segment split successfully"
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });
  
  app.post("/api/captions/:id/merge", validateFirebaseToken, async (req, res) => {
    try {
      const { targetSegmentId } = req.body;
      const segment1 = await storage.getCaptionSegment(req.params.id);
      const segment2 = await storage.getCaptionSegment(targetSegmentId);
      
      if (!segment1 || !segment2) {
        return res.status(404).json({ error: "One or both segments not found" });
      }
      
      const project = await storage.getProject(segment1.projectId);
      if (!project || project.userId !== req.user!.id) {
        return res.status(403).json({ error: "Access denied" });
      }
      
      // Create merged segment
      const mergedSegment = await storage.createCaptionSegment({
        projectId: segment1.projectId,
        startTime: Math.min(Number(segment1.startTime), Number(segment2.startTime)).toString(),
        endTime: Math.max(Number(segment1.endTime), Number(segment2.endTime)).toString(),
        originalText: `${segment1.originalText} ${segment2.originalText}`,
        translatedText: segment1.translatedText && segment2.translatedText ? 
          `${segment1.translatedText} ${segment2.translatedText}` : undefined,
        emotionType: segment1.emotionType,
        emotionConfidence: segment1.emotionConfidence,
        voiceId: segment1.voiceId,
        voiceName: segment1.voiceName,
        prosodySettings: segment1.prosodySettings as any
      });
      
      // Delete original segments
      await storage.deleteCaptionSegment(req.params.id);
      await storage.deleteCaptionSegment(targetSegmentId);
      
      res.json({ 
        segment: mergedSegment,
        message: "Segments merged successfully"
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Advanced voice synthesis with emotion preservation
  app.post("/api/captions/:id/synthesize", validateFirebaseToken, async (req, res) => {
    try {
      const { voiceId, prosodySettings, emotionOverride, preserveOriginalEmotion } = req.body;
      const segment = await storage.getCaptionSegment(req.params.id);
      
      if (!segment) {
        return res.status(404).json({ error: "Caption segment not found" });
      }
      
      const project = await storage.getProject(segment.projectId);
      if (!project || project.userId !== req.user!.id) {
        return res.status(403).json({ error: "Access denied" });
      }
      
      // Use segment's text or provided text
      const textToSynthesize = req.body.text || segment.translatedText || segment.originalText;
      
      // Enhanced prosody settings with emotion consideration
      const enhancedProsodySettings = {
        ...prosodySettings,
        emotion: emotionOverride || segment.emotionType || 'neutral',
        preserveOriginal: preserveOriginalEmotion !== false
      };
      
      // Check user credits
      const creditsRequired = Math.ceil(textToSynthesize.length / 10); // 1 credit per 10 characters
      const userCredits = await storage.getUserCreditsBalance(req.user!.id);
      
      if (userCredits < creditsRequired) {
        return res.status(402).json({ 
          error: "Insufficient credits", 
          required: creditsRequired,
          available: userCredits 
        });
      }
      
      // Generate speech with emotion preservation
      const audioUrl = await ttsService.synthesizeSpeech(
        textToSynthesize,
        voiceId,
        enhancedProsodySettings
      );
      
      // Spend credits
      await storage.spendCredits(
        req.user!.id, 
        creditsRequired, 
        'voice_synthesis', 
        project.id
      );
      
      // Get voice information
      const voice = await storage.getVoice(voiceId) || await storage.getVoiceByGoogleId(voiceId);
      
      await storage.updateCaptionSegment(req.params.id, {
        audioUrl,
        voiceId,
        voiceName: voice?.name,
        prosodySettings: enhancedProsodySettings as any,
        isProcessed: true
      });
      
      // Create usage event
      await storage.createUsageEvent({
        userId: req.user!.id,
        projectId: project.id,
        eventType: 'text_to_speech',
        resourceType: 'caption_segment',
        resourceId: req.params.id,
        creditsUsed: creditsRequired,
        duration: Math.ceil((Number(segment.endTime) - Number(segment.startTime)) * 1000),
        details: {
          voiceId,
          voiceName: voice?.name,
          textLength: textToSynthesize.length,
          emotion: enhancedProsodySettings.emotion
        }
      });

      res.json({ 
        audioUrl, 
        creditsUsed: creditsRequired,
        remainingCredits: userCredits - creditsRequired,
        segment: {
          ...segment,
          audioUrl,
          voiceId,
          voiceName: voice?.name,
          prosodySettings: enhancedProsodySettings,
          isProcessed: true
        }
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });
  
  // Batch synthesis for multiple segments
  app.post("/api/projects/:id/synthesize-batch", validateFirebaseToken, async (req, res) => {
    try {
      const { segmentIds, voiceId, prosodySettings } = req.body;
      const project = await storage.getProject(req.params.id);
      
      if (!project || project.userId !== req.user!.id) {
        return res.status(403).json({ error: "Access denied" });
      }
      
      const results = [];
      let totalCreditsUsed = 0;
      
      for (const segmentId of segmentIds) {
        try {
          const segment = await storage.getCaptionSegment(segmentId);
          if (!segment || segment.projectId !== req.params.id) continue;
          
          const textToSynthesize = segment.translatedText || segment.originalText;
          const creditsRequired = Math.ceil(textToSynthesize.length / 10);
          
          const audioUrl = await ttsService.synthesizeSpeech(
            textToSynthesize,
            voiceId,
            prosodySettings
          );
          
          await storage.updateCaptionSegment(segmentId, {
            audioUrl,
            voiceId,
            prosodySettings: prosodySettings as any,
            isProcessed: true
          });
          
          totalCreditsUsed += creditsRequired;
          results.push({ segmentId, audioUrl, creditsUsed: creditsRequired });
          
        } catch (segmentError) {
          results.push({ segmentId, error: (segmentError as Error).message });
        }
      }
      
      // Spend total credits
      if (totalCreditsUsed > 0) {
        await storage.spendCredits(
          req.user!.id, 
          totalCreditsUsed, 
          'batch_voice_synthesis', 
          project.id
        );
      }
      
      res.json({ 
        results,
        totalCreditsUsed,
        processedSegments: results.filter(r => !r.error).length
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });
  
  // Voice cloning endpoints
  app.post("/api/voices/clone", validateFirebaseToken, upload.single('audio'), async (req, res) => {
    try {
      if (!req.file) {
        return res.status(400).json({ error: "Audio file required for voice cloning" });
      }
      
      const { name, description, isPublic } = req.body;
      
      // Upload audio file for voice cloning
      const audioUrl = await googleStorage.uploadAudio(
        req.file.buffer, 
        `voice-clones/${req.user!.id}/${Date.now()}-${req.file.originalname}`
      );
      
      const voiceClone = await storage.createVoiceClone({
        userId: req.user!.id,
        name,
        sourceAudioUrl: audioUrl,
        emotionCapabilities: ['neutral'],
        cloneQuality: 'standard',
        trainingStatus: 'pending',
        isPublic: isPublic === 'true'
      });
      
      // Start voice cloning process (placeholder for now)
      // In production, this would trigger ML model training
      
      res.json({ 
        voiceClone,
        message: "Voice cloning started. This may take several minutes."
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });
  
  app.get("/api/voices/clones", validateFirebaseToken, async (req, res) => {
    try {
      const voiceClones = await storage.getVoiceClonesByUser(req.user!.id);
      res.json({ voiceClones });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });
  
  app.get("/api/voices/clones/:id", validateFirebaseToken, async (req, res) => {
    try {
      const voiceClone = await storage.getVoiceClone(req.params.id);
      if (!voiceClone || voiceClone.userId !== req.user!.id) {
        return res.status(404).json({ error: "Voice clone not found" });
      }
      res.json({ voiceClone });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Voice library endpoints
  app.get("/api/voices", async (req, res) => {
    try {
      const { language, gender, voiceType, accent, search } = req.query;
      let voices = await storage.getAllVoices();
      
      // Apply filters
      if (language) {
        voices = voices.filter(v => v.language.toLowerCase() === (language as string).toLowerCase());
      }
      if (gender) {
        voices = voices.filter(v => v.gender.toLowerCase() === (gender as string).toLowerCase());
      }
      if (voiceType) {
        voices = voices.filter(v => v.voiceType === voiceType);
      }
      if (accent) {
        voices = voices.filter(v => v.accent?.toLowerCase().includes((accent as string).toLowerCase()));
      }
      if (search) {
        const searchTerm = (search as string).toLowerCase();
        voices = voices.filter(v => 
          v.name.toLowerCase().includes(searchTerm) ||
          v.language.toLowerCase().includes(searchTerm) ||
          v.accent?.toLowerCase().includes(searchTerm) ||
          v.description?.toLowerCase().includes(searchTerm)
        );
      }
      
      res.json({ voices, total: voices.length });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });
  
  app.get("/api/voices/:id", async (req, res) => {
    try {
      const voice = await storage.getVoice(req.params.id);
      if (!voice) {
        return res.status(404).json({ error: "Voice not found" });
      }
      res.json({ voice });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });
  
  app.get("/api/voices/:id/preview", async (req, res) => {
    try {
      const voice = await storage.getVoice(req.params.id);
      if (!voice || !voice.googleVoiceId) {
        return res.status(404).json({ error: "Voice not found" });
      }
      
      const previewText = req.query.text as string || "Hello, this is a preview of my voice. I can speak with different emotions and prosody settings.";
      
      const audioUrl = await ttsService.synthesizeSpeech(
        previewText,
        voice.googleVoiceId,
        {
          pitch: 1.0,
          speed: 1.0,
          energy: 70
        }
      );
      
      res.json({ audioUrl, previewText });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });
  
  app.post("/api/voices/populate", validateFirebaseToken, async (req, res) => {
    try {
      if (req.user?.email !== 'admin@example.com') { // Add proper admin check
        return res.status(403).json({ error: "Admin access required" });
      }
      
      const insertedCount = await ttsService.populateVoicesDatabase();
      res.json({ 
        message: `Successfully populated ${insertedCount} voices`, 
        insertedCount 
      });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });
  
  app.get("/api/voices/languages/available", async (req, res) => {
    try {
      const voices = await storage.getAllVoices();
      const languages = Array.from(new Set(voices.map(v => v.language))).sort();
      const languageStats = languages.map(lang => {
        const langVoices = voices.filter(v => v.language === lang);
        return {
          language: lang,
          count: langVoices.length,
          genders: Array.from(new Set(langVoices.map(v => v.gender))),
          accents: Array.from(new Set(langVoices.map(v => v.accent).filter(Boolean)))
        };
      });
      
      res.json({ languages: languageStats });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Export final video
  app.post("/api/projects/:id/export", validateFirebaseToken, async (req, res) => {
    try {
      const project = await storage.getProject(req.params.id);
      if (!project || project.userId !== req.user!.id) {
        return res.status(404).json({ error: "Project not found" });
      }

      const segments = await storage.getCaptionSegmentsByProject(req.params.id);
      const exportUrl = await timelineManager.exportVideo(project, segments);
      
      res.json({ exportUrl });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Stripe payment routes (if Stripe is configured)
  if (stripe) {
    app.post("/api/create-payment-intent", validateFirebaseToken, async (req, res) => {
      try {
        const { amount } = req.body;
        const paymentIntent = await stripe!.paymentIntents.create({
          amount: Math.round(amount * 100),
          currency: "usd",
        });
        res.json({ clientSecret: paymentIntent.client_secret });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    });

    app.post('/api/create-subscription', validateFirebaseToken, async (req, res) => {
      try {
        const user = req.user!;
        
        if (!user.stripeCustomerId && stripe) {
          const customer = await stripe.customers.create({
            email: user.email,
            name: user.displayName || user.username,
          });

          await storage.updateUserStripeInfo(user.id, customer.id, '');
          user.stripeCustomerId = customer.id;
        }

        const subscription = await stripe!.subscriptions.create({
          customer: user.stripeCustomerId!,
          items: [{
            price: process.env.STRIPE_PRICE_ID || 'price_1234',
          }],
          payment_behavior: 'default_incomplete',
          expand: ['latest_invoice.payment_intent'],
        });

        res.json({
          subscriptionId: subscription.id,
          clientSecret: (subscription.latest_invoice as any)?.payment_intent?.client_secret,
        });
      } catch (error: any) {
        res.status(500).json({ error: error.message });
      }
    });
  }

  // Processing pipeline function
  async function startProcessingPipeline(projectId: string, videoUrl: string, wss: WebSocketServer) {
    try {
      // Extract audio from video
      const audioUrl = await audioProcessor.extractAudio(videoUrl);
      
      // Speech to text with emotion analysis
      const transcription = await speechProcessor.processAudio(audioUrl);
      
      // Detect emotions in the audio
      const emotionData = await emotionDetector.analyzeEmotion(audioUrl);
      
      // Create caption segments
      for (const segment of transcription.segments) {
        await storage.createCaptionSegment({
          projectId,
          startTime: segment.startTime.toString(),
          endTime: segment.endTime.toString(),
          originalText: segment.text,
          emotionType: segment.emotion || 'neutral',
          emotionConfidence: segment.confidence?.toString() || '0.5',
        });
      }

      // Update project status
      await storage.updateProject(projectId, { 
        status: 'completed',
        processingProgress: 100,
        emotionAnalysisData: emotionData
      });

      // Notify clients via WebSocket
      wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify({
            type: 'processing_complete',
            projectId,
            status: 'completed'
          }));
        }
      });

    } catch (error) {
      console.error('Processing pipeline error:', error);
      await storage.updateProject(projectId, { 
        status: 'error',
        processingProgress: 0
      });

      // Notify clients of error
      wss.clients.forEach((client) => {
        if (client.readyState === WebSocket.OPEN) {
          client.send(JSON.stringify({
            type: 'processing_error',
            projectId,
            error: (error as Error).message
          }));
        }
      });
    }
  }

  // ========================================
  // ADMIN API ROUTES - Comprehensive Management
  // ========================================

  // Admin User Management
  app.get("/api/admin/users", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { limit, offset, search, role, isActive } = req.query;
      const options = {
        limit: limit ? parseInt(limit as string) : undefined,
        offset: offset ? parseInt(offset as string) : undefined,
        search: search as string,
        role: role as string,
        isActive: isActive === 'true' ? true : isActive === 'false' ? false : undefined
      };
      
      const result = await storage.getAllUsers(options);
      await logAdminAction(req.user!.id, 'users_list', 'users', undefined, { options }, req);
      
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/admin/users/analytics", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { timeframe } = req.query;
      const usersWithAnalytics = await storage.getUsersWithAnalytics(timeframe as string);
      
      await logAdminAction(req.user!.id, 'users_analytics', 'analytics', undefined, { timeframe }, req);
      res.json({ users: usersWithAnalytics });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.put("/api/admin/users/bulk", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { userIds, updates } = req.body;
      if (!Array.isArray(userIds) || userIds.length === 0) {
        return res.status(400).json({ error: "User IDs array is required" });
      }
      
      const updatedUsers = await storage.bulkUpdateUsers(userIds, updates);
      await logAdminAction(req.user!.id, 'users_bulk_update', 'users', undefined, { userIds, updates }, req);
      
      res.json({ users: updatedUsers });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/admin/users/:id", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const user = await storage.getUser(req.params.id);
      if (!user) {
        return res.status(404).json({ error: "User not found" });
      }
      
      const activity = await storage.getUserActivity(req.params.id, 50);
      const financials = await storage.getUserFinancials(req.params.id);
      
      await logAdminAction(req.user!.id, 'user_view', 'user', req.params.id, undefined, req);
      res.json({ user, activity, financials });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.put("/api/admin/users/:id", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const updatedUser = await storage.updateUser(req.params.id, req.body);
      await logAdminAction(req.user!.id, 'user_update', 'user', req.params.id, req.body, req);
      
      res.json({ user: updatedUser });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.delete("/api/admin/users/:id", validateFirebaseToken, requireSuperAdmin, async (req: AdminRequest, res) => {
    try {
      const success = await storage.deleteUser(req.params.id);
      await logAdminAction(req.user!.id, 'user_delete', 'user', req.params.id, undefined, req);
      
      res.json({ success });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin Credits Management
  app.get("/api/admin/credits/transactions", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { limit, offset, userId, type } = req.query;
      const options = {
        limit: limit ? parseInt(limit as string) : undefined,
        offset: offset ? parseInt(offset as string) : undefined,
        userId: userId as string,
        type: type as string
      };
      
      const result = await storage.getAllCreditsTransactions(options);
      await logAdminAction(req.user!.id, 'credits_transactions_list', 'credits', undefined, { options }, req);
      
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/admin/credits/bulk-add", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { operations } = req.body;
      if (!Array.isArray(operations) || operations.length === 0) {
        return res.status(400).json({ error: "Operations array is required" });
      }
      
      const transactions = await storage.bulkAddCredits(operations);
      await logAdminAction(req.user!.id, 'credits_bulk_add', 'credits', undefined, { operations }, req);
      
      res.json({ transactions });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/admin/credits/analytics", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { timeframe } = req.query;
      const analytics = await storage.getCreditsAnalytics(timeframe as string);
      const packageUsage = await storage.getCreditsPackageUsage();
      
      await logAdminAction(req.user!.id, 'credits_analytics', 'analytics', undefined, { timeframe }, req);
      res.json({ ...analytics, packageUsage });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin Voices Management
  app.get("/api/admin/voices", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const voices = await storage.getAllVoicesAdmin();
      const usageAnalytics = await storage.getVoiceUsageAnalytics();
      
      await logAdminAction(req.user!.id, 'voices_list', 'voices', undefined, undefined, req);
      res.json({ voices, usageAnalytics });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.put("/api/admin/voices/bulk", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { voiceIds, updates } = req.body;
      if (!Array.isArray(voiceIds) || voiceIds.length === 0) {
        return res.status(400).json({ error: "Voice IDs array is required" });
      }
      
      const updatedVoices = await storage.bulkUpdateVoices(voiceIds, updates);
      await logAdminAction(req.user!.id, 'voices_bulk_update', 'voices', undefined, { voiceIds, updates }, req);
      
      res.json({ voices: updatedVoices });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/admin/voices/:id/test", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { testText } = req.body;
      if (!testText) {
        return res.status(400).json({ error: "Test text is required" });
      }
      
      const result = await storage.testVoiceQuality(req.params.id, testText);
      await logAdminAction(req.user!.id, 'voice_test', 'voice', req.params.id, { testText }, req);
      
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/admin/voices/:id/metrics", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const metrics = await storage.getVoicePerformanceMetrics(req.params.id);
      await logAdminAction(req.user!.id, 'voice_metrics', 'voice', req.params.id, undefined, req);
      
      res.json(metrics);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin API Management
  app.get("/api/admin/api-keys", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { limit, offset, userId, isActive } = req.query;
      const options = {
        limit: limit ? parseInt(limit as string) : undefined,
        offset: offset ? parseInt(offset as string) : undefined,
        userId: userId as string,
        isActive: isActive === 'true' ? true : isActive === 'false' ? false : undefined
      };
      
      const result = await storage.getAllApiKeys(options);
      await logAdminAction(req.user!.id, 'api_keys_list', 'api_keys', undefined, { options }, req);
      
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/admin/api/analytics", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { timeframe } = req.query;
      const analytics = await storage.getApiUsageAnalytics(timeframe as string);
      
      await logAdminAction(req.user!.id, 'api_analytics', 'analytics', undefined, { timeframe }, req);
      res.json(analytics);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.put("/api/admin/api-keys/:id/rate-limit", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { rateLimit } = req.body;
      if (typeof rateLimit !== 'number') {
        return res.status(400).json({ error: "Rate limit must be a number" });
      }
      
      const apiKey = await storage.updateApiRateLimit(req.params.id, rateLimit);
      await logAdminAction(req.user!.id, 'api_key_rate_limit', 'api_key', req.params.id, { rateLimit }, req);
      
      res.json({ apiKey });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/admin/api-keys/:id/stats", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const stats = await storage.getApiKeyUsageStats(req.params.id);
      await logAdminAction(req.user!.id, 'api_key_stats', 'api_key', req.params.id, undefined, req);
      
      res.json(stats);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin Projects Management
  app.get("/api/admin/projects", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { limit, offset, status, userId } = req.query;
      const options = {
        limit: limit ? parseInt(limit as string) : undefined,
        offset: offset ? parseInt(offset as string) : undefined,
        status: status as string,
        userId: userId as string
      };
      
      const result = await storage.getAllProjects(options);
      await logAdminAction(req.user!.id, 'projects_list', 'projects', undefined, { options }, req);
      
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/admin/projects/analytics", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { timeframe } = req.query;
      const analytics = await storage.getProjectAnalytics(timeframe as string);
      const processingMetrics = await storage.getProjectProcessingMetrics();
      
      await logAdminAction(req.user!.id, 'projects_analytics', 'analytics', undefined, { timeframe }, req);
      res.json({ ...analytics, processingMetrics });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.put("/api/admin/projects/bulk", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { projectIds, updates } = req.body;
      if (!Array.isArray(projectIds) || projectIds.length === 0) {
        return res.status(400).json({ error: "Project IDs array is required" });
      }
      
      const updatedProjects = await storage.bulkUpdateProjects(projectIds, updates);
      await logAdminAction(req.user!.id, 'projects_bulk_update', 'projects', undefined, { projectIds, updates }, req);
      
      res.json({ projects: updatedProjects });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.delete("/api/admin/projects/bulk", validateFirebaseToken, requireSuperAdmin, async (req: AdminRequest, res) => {
    try {
      const { projectIds } = req.body;
      if (!Array.isArray(projectIds) || projectIds.length === 0) {
        return res.status(400).json({ error: "Project IDs array is required" });
      }
      
      const success = await storage.deleteProjects(projectIds);
      await logAdminAction(req.user!.id, 'projects_bulk_delete', 'projects', undefined, { projectIds }, req);
      
      res.json({ success });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin Processing Jobs Management
  app.get("/api/admin/processing-jobs", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { limit, offset, status, type } = req.query;
      const options = {
        limit: limit ? parseInt(limit as string) : undefined,
        offset: offset ? parseInt(offset as string) : undefined,
        status: status as string,
        type: type as string
      };
      
      const result = await storage.getAllProcessingJobs(options);
      await logAdminAction(req.user!.id, 'processing_jobs_list', 'processing_jobs', undefined, { options }, req);
      
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/admin/processing-jobs/analytics", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { timeframe } = req.query;
      const analytics = await storage.getProcessingJobAnalytics(timeframe as string);
      
      await logAdminAction(req.user!.id, 'processing_jobs_analytics', 'analytics', undefined, { timeframe }, req);
      res.json(analytics);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/admin/processing-jobs/retry", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { jobIds } = req.body;
      if (!Array.isArray(jobIds) || jobIds.length === 0) {
        return res.status(400).json({ error: "Job IDs array is required" });
      }
      
      const retryJobs = await storage.retryFailedJobs(jobIds);
      await logAdminAction(req.user!.id, 'processing_jobs_retry', 'processing_jobs', undefined, { jobIds }, req);
      
      res.json({ jobs: retryJobs });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/admin/processing-jobs/cancel", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { jobIds } = req.body;
      if (!Array.isArray(jobIds) || jobIds.length === 0) {
        return res.status(400).json({ error: "Job IDs array is required" });
      }
      
      const success = await storage.cancelProcessingJobs(jobIds);
      await logAdminAction(req.user!.id, 'processing_jobs_cancel', 'processing_jobs', undefined, { jobIds }, req);
      
      res.json({ success });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin Analytics & Monitoring
  app.get("/api/admin/analytics/usage", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { timeframe, eventType } = req.query;
      const analytics = await storage.getUsageAnalytics(timeframe as string, eventType as string);
      
      await logAdminAction(req.user!.id, 'usage_analytics', 'analytics', undefined, { timeframe, eventType }, req);
      res.json(analytics);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/admin/analytics/system-health", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const metrics = await storage.getSystemHealthMetrics();
      await logAdminAction(req.user!.id, 'system_health', 'system', undefined, undefined, req);
      
      res.json(metrics);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/admin/analytics/engagement", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const metrics = await storage.getUserEngagementMetrics();
      await logAdminAction(req.user!.id, 'engagement_metrics', 'analytics', undefined, undefined, req);
      
      res.json(metrics);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/admin/analytics/revenue", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { timeframe } = req.query;
      const analytics = await storage.getRevenueAnalytics(timeframe as string);
      
      await logAdminAction(req.user!.id, 'revenue_analytics', 'analytics', undefined, { timeframe }, req);
      res.json(analytics);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin Security & Audit
  app.get("/api/admin/audit-logs", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { limit, offset, adminUserId, action, targetType } = req.query;
      const options = {
        limit: limit ? parseInt(limit as string) : undefined,
        offset: offset ? parseInt(offset as string) : undefined,
        adminUserId: adminUserId as string,
        action: action as string,
        targetType: targetType as string
      };
      
      const result = await storage.getAdminAuditLogs(options);
      await logAdminAction(req.user!.id, 'audit_logs_view', 'audit', undefined, { options }, req);
      
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/admin/security-events", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { limit, offset, severity } = req.query;
      const options = {
        limit: limit ? parseInt(limit as string) : undefined,
        offset: offset ? parseInt(offset as string) : undefined,
        severity: severity as string
      };
      
      const result = await storage.getSecurityEvents(options);
      await logAdminAction(req.user!.id, 'security_events_view', 'security', undefined, { options }, req);
      
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/admin/users/:id/login-history", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { limit } = req.query;
      const history = await storage.getUserLoginHistory(req.params.id, limit ? parseInt(limit as string) : undefined);
      
      await logAdminAction(req.user!.id, 'user_login_history', 'user', req.params.id, undefined, req);
      res.json({ history });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin System Configuration
  app.get("/api/admin/config", validateFirebaseToken, requireSuperAdmin, async (req: AdminRequest, res) => {
    try {
      const config = await storage.getSystemConfiguration();
      await logAdminAction(req.user!.id, 'config_view', 'system', undefined, undefined, req);
      
      res.json(config);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.put("/api/admin/config", validateFirebaseToken, requireSuperAdmin, async (req: AdminRequest, res) => {
    try {
      const updatedConfig = await storage.updateSystemConfiguration(req.body);
      await logAdminAction(req.user!.id, 'config_update', 'system', undefined, req.body, req);
      
      res.json(updatedConfig);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/admin/feature-flags", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const flags = await storage.getFeatureFlags();
      await logAdminAction(req.user!.id, 'feature_flags_view', 'system', undefined, undefined, req);
      
      res.json(flags);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.put("/api/admin/feature-flags/:flag", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { enabled } = req.body;
      if (typeof enabled !== 'boolean') {
        return res.status(400).json({ error: "Enabled must be a boolean" });
      }
      
      const success = await storage.updateFeatureFlag(req.params.flag, enabled);
      await logAdminAction(req.user!.id, 'feature_flag_update', 'feature_flag', req.params.flag, { enabled }, req);
      
      res.json({ success });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin Maintenance & Support
  app.get("/api/admin/database/metrics", validateFirebaseToken, requireSuperAdmin, async (req: AdminRequest, res) => {
    try {
      const metrics = await storage.getDatabaseMetrics();
      await logAdminAction(req.user!.id, 'database_metrics', 'system', undefined, undefined, req);
      
      res.json(metrics);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/admin/maintenance/cleanup", validateFirebaseToken, requireSuperAdmin, async (req: AdminRequest, res) => {
    try {
      const { older_than_days, data_types } = req.body;
      if (!older_than_days || !Array.isArray(data_types)) {
        return res.status(400).json({ error: "older_than_days and data_types array are required" });
      }
      
      const result = await storage.cleanupOldData({ older_than_days, data_types });
      await logAdminAction(req.user!.id, 'data_cleanup', 'system', undefined, { older_than_days, data_types }, req);
      
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/admin/reports/generate", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { reportType } = req.body;
      if (!reportType) {
        return res.status(400).json({ error: "Report type is required" });
      }
      
      const report = await storage.generateSystemReport(reportType);
      await logAdminAction(req.user!.id, 'report_generate', 'report', report.reportId, { reportType }, req);
      
      res.json(report);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin Voice Clones Management
  app.get("/api/admin/voice-clones", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { limit, offset, userId, status } = req.query;
      const options = {
        limit: limit ? parseInt(limit as string) : undefined,
        offset: offset ? parseInt(offset as string) : undefined,
        userId: userId as string,
        status: status as string
      };
      
      const result = await storage.getAllVoiceClones(options);
      await logAdminAction(req.user!.id, 'voice_clones_list', 'voice_clones', undefined, { options }, req);
      
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/admin/voice-clones/analytics", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const analytics = await storage.getVoiceCloneAnalytics();
      await logAdminAction(req.user!.id, 'voice_clones_analytics', 'analytics', undefined, undefined, req);
      
      res.json(analytics);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.put("/api/admin/voice-clones/bulk", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { cloneIds, updates } = req.body;
      if (!Array.isArray(cloneIds) || cloneIds.length === 0) {
        return res.status(400).json({ error: "Clone IDs array is required" });
      }
      
      const updatedClones = await storage.bulkUpdateVoiceClones(cloneIds, updates);
      await logAdminAction(req.user!.id, 'voice_clones_bulk_update', 'voice_clones', undefined, { cloneIds, updates }, req);
      
      res.json({ voiceClones: updatedClones });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.delete("/api/admin/voice-clones/bulk", validateFirebaseToken, requireSuperAdmin, async (req: AdminRequest, res) => {
    try {
      const { cloneIds } = req.body;
      if (!Array.isArray(cloneIds) || cloneIds.length === 0) {
        return res.status(400).json({ error: "Clone IDs array is required" });
      }
      
      const success = await storage.deleteVoiceClones(cloneIds);
      await logAdminAction(req.user!.id, 'voice_clones_bulk_delete', 'voice_clones', undefined, { cloneIds }, req);
      
      res.json({ success });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Admin Subscriptions Management
  app.get("/api/admin/subscriptions", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { limit, offset, status, planId } = req.query;
      const options = {
        limit: limit ? parseInt(limit as string) : undefined,
        offset: offset ? parseInt(offset as string) : undefined,
        status: status as string,
        planId: planId as string
      };
      
      const result = await storage.getAllSubscriptions(options);
      await logAdminAction(req.user!.id, 'subscriptions_list', 'subscriptions', undefined, { options }, req);
      
      res.json(result);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/admin/subscriptions/analytics", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { timeframe } = req.query;
      const analytics = await storage.getSubscriptionAnalytics(timeframe as string);
      
      await logAdminAction(req.user!.id, 'subscriptions_analytics', 'analytics', undefined, { timeframe }, req);
      res.json(analytics);
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.put("/api/admin/subscriptions/bulk", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const { subscriptionIds, updates } = req.body;
      if (!Array.isArray(subscriptionIds) || subscriptionIds.length === 0) {
        return res.status(400).json({ error: "Subscription IDs array is required" });
      }
      
      const updatedSubscriptions = await storage.bulkUpdateSubscriptions(subscriptionIds, updates);
      await logAdminAction(req.user!.id, 'subscriptions_bulk_update', 'subscriptions', undefined, { subscriptionIds, updates }, req);
      
      res.json({ subscriptions: updatedSubscriptions });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.get("/api/admin/subscriptions/:id/payment-history", validateFirebaseToken, requireAdmin, async (req: AdminRequest, res) => {
    try {
      const history = await storage.getSubscriptionPaymentHistory(req.params.id);
      await logAdminAction(req.user!.id, 'subscription_payment_history', 'subscription', req.params.id, undefined, req);
      
      res.json({ history });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  return httpServer;
}
