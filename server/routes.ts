import type { Express } from "express";
import { createServer, type Server, type IncomingMessage } from "http";
import { WebSocketServer, WebSocket } from "ws";
import multer from "multer";
import Stripe from "stripe";
import { storage } from "./storage";
import { validateFirebaseToken, verifyFirebaseToken } from "./middleware/auth/firebase/validator";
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

  // Caption segments
  app.get("/api/projects/:id/captions", validateFirebaseToken, async (req, res) => {
    try {
      const project = await storage.getProject(req.params.id);
      if (!project || project.userId !== req.user!.id) {
        return res.status(404).json({ error: "Project not found" });
      }

      const segments = await storage.getCaptionSegmentsByProject(req.params.id);
      res.json({ segments });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.put("/api/captions/:id", validateFirebaseToken, async (req, res) => {
    try {
      const segment = await storage.updateCaptionSegment(req.params.id, req.body);
      res.json({ segment });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Voice synthesis
  app.post("/api/captions/:id/synthesize", validateFirebaseToken, async (req, res) => {
    try {
      const { voiceId, prosodySettings } = req.body;
      const segment = await storage.getCaptionSegmentsByProject(req.params.id);
      
      // Generate speech with emotion preservation
      const audioUrl = await ttsService.synthesizeSpeech(
        req.body.text,
        voiceId,
        prosodySettings
      );

      await storage.updateCaptionSegment(req.params.id, {
        audioUrl,
        voiceId,
        prosodySettings,
        isProcessed: true
      });

      res.json({ audioUrl });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // Voice library
  app.get("/api/voices", async (req, res) => {
    try {
      const { language } = req.query;
      const voices = language 
        ? await storage.getVoicesByLanguage(language as string)
        : await storage.getAllVoices();
      res.json({ voices });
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

  return httpServer;
}
