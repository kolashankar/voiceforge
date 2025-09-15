import { 
  type User, 
  type InsertUser, 
  type Project, 
  type InsertProject,
  type CaptionSegment,
  type InsertCaptionSegment,
  type Voice,
  type ProcessingJob,
  type InsertProcessingJob,
  type Subscription,
  type CreditsTransaction,
  type InsertCreditsTransaction,
  type UsageEvent,
  type InsertUsageEvent,
  type ApiKey,
  type InsertApiKey,
  type VoiceClone,
  type InsertVoiceClone,
  users, 
  projects, 
  captionSegments, 
  voices, 
  processingJobs,
  subscriptions,
  creditsTransactions,
  usageEvents,
  apiKeys,
  voiceClones
} from "@shared/schema";
import { db } from "./db";
import { eq, and, desc, sql } from "drizzle-orm";

export interface IStorage {
  // User management
  getUser(id: string): Promise<User | undefined>;
  getUserByEmail(email: string): Promise<User | undefined>;
  getUserByFirebaseUid(firebaseUid: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  updateUser(id: string, updates: Partial<User>): Promise<User>;
  updateUserStripeInfo(id: string, stripeCustomerId: string, stripeSubscriptionId: string): Promise<User>;
  
  // Project management
  getProject(id: string): Promise<Project | undefined>;
  getProjectsByUser(userId: string): Promise<Project[]>;
  createProject(project: InsertProject): Promise<Project>;
  updateProject(id: string, updates: Partial<Project>): Promise<Project>;
  deleteProject(id: string): Promise<boolean>;
  
  // Caption segments
  getCaptionSegmentsByProject(projectId: string): Promise<CaptionSegment[]>;
  getCaptionSegment(id: string): Promise<CaptionSegment | undefined>;
  createCaptionSegment(segment: InsertCaptionSegment): Promise<CaptionSegment>;
  updateCaptionSegment(id: string, updates: Partial<CaptionSegment>): Promise<CaptionSegment>;
  deleteCaptionSegment(id: string): Promise<boolean>;
  
  // Audio waveforms
  getAudioWaveformBySegment(segmentId: string): Promise<any>;
  createAudioWaveform(waveform: any): Promise<any>;
  
  // Emotion analytics
  getEmotionAnalyticsBySegment(segmentId: string): Promise<any>;
  createEmotionAnalytics(analytics: any): Promise<any>;
  
  // Voice management
  getAllVoices(): Promise<Voice[]>;
  getVoicesByLanguage(language: string): Promise<Voice[]>;
  getVoice(id: string): Promise<Voice | undefined>;
  getVoiceByGoogleId(googleVoiceId: string): Promise<Voice | undefined>;
  createVoice(voice: Omit<Voice, 'id' | 'createdAt'>): Promise<Voice>;
  updateVoice(id: string, updates: Partial<Voice>): Promise<Voice>;
  deleteVoice(id: string): Promise<boolean>;
  
  // Processing jobs
  createProcessingJob(job: InsertProcessingJob): Promise<ProcessingJob>;
  updateProcessingJob(id: string, updates: Partial<ProcessingJob>): Promise<ProcessingJob>;
  getProcessingJobsByProject(projectId: string): Promise<ProcessingJob[]>;
  
  // Subscriptions
  getSubscriptionByUser(userId: string): Promise<Subscription | undefined>;
  createSubscription(subscription: Omit<Subscription, 'id' | 'createdAt' | 'updatedAt'>): Promise<Subscription>;
  updateSubscription(id: string, updates: Partial<Subscription>): Promise<Subscription>;
  
  // Credits and transactions
  getCreditsTransactionsByUser(userId: string): Promise<CreditsTransaction[]>;
  createCreditsTransaction(transaction: InsertCreditsTransaction): Promise<CreditsTransaction>;
  getCreditsTransaction(id: string): Promise<CreditsTransaction | undefined>;
  spendCredits(userId: string, amount: number, reason: string, projectId?: string, processingJobId?: string): Promise<CreditsTransaction>;
  addCredits(userId: string, amount: number, reason: string, stripePaymentIntentId?: string): Promise<CreditsTransaction>;
  getUserCreditsBalance(userId: string): Promise<number>;
  
  // Usage tracking
  createUsageEvent(event: InsertUsageEvent): Promise<UsageEvent>;
  getUsageEventsByUser(userId: string, limit?: number): Promise<UsageEvent[]>;
  getUsageEventsByProject(projectId: string): Promise<UsageEvent[]>;
  
  // API keys
  createApiKey(apiKey: InsertApiKey): Promise<ApiKey>;
  getApiKeysByUser(userId: string): Promise<ApiKey[]>;
  getApiKeyByHash(keyHash: string): Promise<ApiKey | undefined>;
  updateApiKey(id: string, updates: Partial<ApiKey>): Promise<ApiKey>;
  deleteApiKey(id: string): Promise<boolean>;
  
  // Voice clones
  createVoiceClone(voiceClone: InsertVoiceClone): Promise<VoiceClone>;
  updateVoiceClone(id: string, updates: Partial<VoiceClone>): Promise<VoiceClone>;
  getVoiceClonesByUser(userId: string): Promise<VoiceClone[]>;
  getVoiceClone(id: string): Promise<VoiceClone | undefined>;

  // ADMIN METHODS - Comprehensive platform management
  
  // Admin User Management
  getAllUsers(options?: { limit?: number; offset?: number; search?: string; role?: string; isActive?: boolean }): Promise<{ users: User[]; total: number }>;
  getUsersWithAnalytics(timeframe?: string): Promise<Array<User & { projectCount: number; creditsSpent: number; lastActivity?: Date }>>;
  bulkUpdateUsers(userIds: string[], updates: Partial<User>): Promise<User[]>;
  deleteUser(userId: string): Promise<boolean>;
  getUserActivity(userId: string, limit?: number): Promise<UsageEvent[]>;
  getUserFinancials(userId: string): Promise<{ totalSpent: number; creditsBalance: number; subscriptionValue: number }>;
  
  // Admin Credits Management
  getAllCreditsTransactions(options?: { limit?: number; offset?: number; userId?: string; type?: string }): Promise<{ transactions: CreditsTransaction[]; total: number }>;
  bulkAddCredits(operations: Array<{ userId: string; amount: number; reason: string }>): Promise<CreditsTransaction[]>;
  getCreditsAnalytics(timeframe?: string): Promise<{ totalSpent: number; totalAdded: number; avgPerUser: number; trends: any[] }>;
  getCreditsPackageUsage(): Promise<Array<{ packageId: string; sales: number; revenue: number }>>;
  
  // Admin Voices Management  
  getAllVoicesAdmin(): Promise<Voice[]>;
  getVoiceUsageAnalytics(): Promise<Array<{ voiceId: string; usageCount: number; popularityScore: number }>>;
  bulkUpdateVoices(voiceIds: string[], updates: Partial<Voice>): Promise<Voice[]>;
  testVoiceQuality(voiceId: string, testText: string): Promise<{ qualityScore: number; issues: string[] }>;
  getVoicePerformanceMetrics(voiceId: string): Promise<{ avgProcessingTime: number; successRate: number; userRating: number }>;
  
  // Admin API Management
  getAllApiKeys(options?: { limit?: number; offset?: number; userId?: string; isActive?: boolean }): Promise<{ apiKeys: ApiKey[]; total: number }>;
  getApiUsageAnalytics(timeframe?: string): Promise<{ totalRequests: number; uniqueUsers: number; topEndpoints: any[] }>;
  updateApiRateLimit(apiKeyId: string, rateLimit: number): Promise<ApiKey>;
  getApiKeyUsageStats(apiKeyId: string): Promise<{ requests: number; lastUsed?: Date; errors: number }>;
  
  // Admin Subscriptions Management
  getAllSubscriptions(options?: { limit?: number; offset?: number; status?: string; planId?: string }): Promise<{ subscriptions: Subscription[]; total: number }>;
  getSubscriptionAnalytics(timeframe?: string): Promise<{ totalRevenue: number; activeSubscriptions: number; churnRate: number; conversionRate: number }>;
  bulkUpdateSubscriptions(subscriptionIds: string[], updates: Partial<Subscription>): Promise<Subscription[]>;
  getSubscriptionPaymentHistory(subscriptionId: string): Promise<any[]>;
  
  // Admin Project Management
  getAllProjects(options?: { limit?: number; offset?: number; status?: string; userId?: string }): Promise<{ projects: Project[]; total: number }>;
  getProjectAnalytics(timeframe?: string): Promise<{ totalProjects: number; avgDuration: number; successRate: number; popularFormats: any[] }>;
  bulkUpdateProjects(projectIds: string[], updates: Partial<Project>): Promise<Project[]>;
  deleteProjects(projectIds: string[]): Promise<boolean>;
  getProjectProcessingMetrics(): Promise<{ avgProcessingTime: number; queueLength: number; failureRate: number }>;
  
  // Admin Processing Jobs Management
  getAllProcessingJobs(options?: { limit?: number; offset?: number; status?: string; type?: string }): Promise<{ jobs: ProcessingJob[]; total: number }>;
  getProcessingJobAnalytics(timeframe?: string): Promise<{ totalJobs: number; avgProcessingTime: number; successRate: number; bottlenecks: any[] }>;
  retryFailedJobs(jobIds: string[]): Promise<ProcessingJob[]>;
  cancelProcessingJobs(jobIds: string[]): Promise<boolean>;
  
  // Admin Usage Events & Analytics
  getUsageAnalytics(timeframe?: string, eventType?: string): Promise<{ totalEvents: number; uniqueUsers: number; trends: any[]; breakdown: any[] }>;
  getSystemHealthMetrics(): Promise<{ uptime: number; memoryUsage: number; cpuUsage: number; dbConnections: number; errorRate: number }>;
  getUserEngagementMetrics(): Promise<{ dailyActiveUsers: number; weeklyActiveUsers: number; avgSessionDuration: number; retentionRate: number }>;
  getRevenueAnalytics(timeframe?: string): Promise<{ totalRevenue: number; subscriptionRevenue: number; creditsRevenue: number; trends: any[] }>;
  
  // Admin Security & Audit
  createAdminAuditLog(log: { adminUserId: string; action: string; targetType: string; targetId?: string; details?: any; ipAddress?: string; userAgent?: string }): Promise<any>;
  getAdminAuditLogs(options?: { limit?: number; offset?: number; adminUserId?: string; action?: string; targetType?: string }): Promise<{ logs: any[]; total: number }>;
  getSecurityEvents(options?: { limit?: number; offset?: number; severity?: string }): Promise<{ events: any[]; total: number }>;
  getUserLoginHistory(userId: string, limit?: number): Promise<any[]>;
  
  // Admin System Configuration
  getSystemConfiguration(): Promise<{ [key: string]: any }>;
  updateSystemConfiguration(config: { [key: string]: any }): Promise<{ [key: string]: any }>;
  getFeatureFlags(): Promise<{ [key: string]: boolean }>;
  updateFeatureFlag(flag: string, enabled: boolean): Promise<boolean>;
  
  // Admin Support & Maintenance
  getDatabaseMetrics(): Promise<{ tableStats: any[]; indexUsage: any[]; queryPerformance: any[] }>;
  cleanupOldData(options: { older_than_days: number; data_types: string[] }): Promise<{ deleted: number; freed_space: string }>;
  generateSystemReport(reportType: string): Promise<{ reportId: string; downloadUrl: string; generatedAt: Date }>;
  
  // Admin Voice Clone Management
  getAllVoiceClones(options?: { limit?: number; offset?: number; userId?: string; status?: string }): Promise<{ voiceClones: VoiceClone[]; total: number }>;
  getVoiceCloneAnalytics(): Promise<{ totalClones: number; successRate: number; avgTrainingTime: number; storageUsed: string }>;
  bulkUpdateVoiceClones(cloneIds: string[], updates: Partial<VoiceClone>): Promise<VoiceClone[]>;
  deleteVoiceClones(cloneIds: string[]): Promise<boolean>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.id, id));
    return user || undefined;
  }

  async getUserByEmail(email: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.email, email));
    return user || undefined;
  }

  async getUserByFirebaseUid(firebaseUid: string): Promise<User | undefined> {
    const [user] = await db.select().from(users).where(eq(users.firebaseUid, firebaseUid));
    return user || undefined;
  }

  async createUser(insertUser: InsertUser): Promise<User> {
    const [user] = await db
      .insert(users)
      .values(insertUser)
      .returning();
    return user;
  }

  async updateUser(id: string, updates: Partial<User>): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  async updateUserStripeInfo(id: string, stripeCustomerId: string, stripeSubscriptionId: string): Promise<User> {
    const [user] = await db
      .update(users)
      .set({ 
        stripeCustomerId, 
        stripeSubscriptionId,
        updatedAt: new Date()
      })
      .where(eq(users.id, id))
      .returning();
    return user;
  }

  async getProject(id: string): Promise<Project | undefined> {
    const [project] = await db.select().from(projects).where(eq(projects.id, id));
    return project || undefined;
  }

  async getProjectsByUser(userId: string): Promise<Project[]> {
    return await db
      .select()
      .from(projects)
      .where(eq(projects.userId, userId))
      .orderBy(desc(projects.createdAt));
  }

  async createProject(insertProject: InsertProject): Promise<Project> {
    const [project] = await db
      .insert(projects)
      .values(insertProject)
      .returning();
    return project;
  }

  async updateProject(id: string, updates: Partial<Project>): Promise<Project> {
    const [project] = await db
      .update(projects)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(projects.id, id))
      .returning();
    return project;
  }

  async deleteProject(id: string): Promise<boolean> {
    if (!id) {
      throw new Error('Project ID is required');
    }
    const result = await db.delete(projects).where(eq(projects.id, id)).returning({ id: projects.id });
    return result.length > 0;
  }

  async getCaptionSegmentsByProject(projectId: string): Promise<CaptionSegment[]> {
    return await db
      .select()
      .from(captionSegments)
      .where(eq(captionSegments.projectId, projectId))
      .orderBy(captionSegments.startTime);
  }

  async createCaptionSegment(segment: InsertCaptionSegment): Promise<CaptionSegment> {
    const [captionSegment] = await db
      .insert(captionSegments)
      .values(segment)
      .returning();
    return captionSegment;
  }

  async updateCaptionSegment(id: string, updates: Partial<CaptionSegment>): Promise<CaptionSegment> {
    const [segment] = await db
      .update(captionSegments)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(captionSegments.id, id))
      .returning();
    return segment;
  }

  async getCaptionSegment(id: string): Promise<CaptionSegment | undefined> {
    const [segment] = await db.select().from(captionSegments).where(eq(captionSegments.id, id));
    return segment || undefined;
  }

  async deleteCaptionSegment(id: string): Promise<boolean> {
    if (!id) {
      throw new Error('Caption segment ID is required');
    }
    const result = await db.delete(captionSegments).where(eq(captionSegments.id, id)).returning({ id: captionSegments.id });
    return result.length > 0;
  }
  
  // Audio waveforms implementation
  async getAudioWaveformBySegment(segmentId: string): Promise<any> {
    // Return placeholder for now - will implement full waveform storage later
    return {
      segmentId,
      originalWaveform: [],
      processedWaveform: [],
      pitchData: []
    };
  }
  
  async createAudioWaveform(waveform: any): Promise<any> {
    // Placeholder implementation
    return waveform;
  }
  
  // Emotion analytics implementation
  async getEmotionAnalyticsBySegment(segmentId: string): Promise<any> {
    // Return placeholder for now
    return {
      segmentId,
      detectedEmotions: [{ emotion: 'neutral', confidence: 0.8 }],
      emotionIntensity: 0.5,
      recommendedVoices: []
    };
  }
  
  async createEmotionAnalytics(analytics: any): Promise<any> {
    // Placeholder implementation
    return analytics;
  }

  async getAllVoices(): Promise<Voice[]> {
    return await db.select().from(voices).where(eq(voices.isActive, true));
  }

  async getVoicesByLanguage(language: string): Promise<Voice[]> {
    return await db
      .select()
      .from(voices)
      .where(and(eq(voices.language, language), eq(voices.isActive, true)));
  }

  async getVoice(id: string): Promise<Voice | undefined> {
    const [voice] = await db.select().from(voices).where(eq(voices.id, id));
    return voice || undefined;
  }

  async getVoiceByGoogleId(googleVoiceId: string): Promise<Voice | undefined> {
    const [voice] = await db.select().from(voices).where(eq(voices.googleVoiceId, googleVoiceId));
    return voice || undefined;
  }

  async createVoice(insertVoice: Omit<Voice, 'id' | 'createdAt'>): Promise<Voice> {
    const [voice] = await db
      .insert(voices)
      .values(insertVoice)
      .returning();
    return voice;
  }

  async updateVoice(id: string, updates: Partial<Voice>): Promise<Voice> {
    const [voice] = await db
      .update(voices)
      .set(updates)
      .where(eq(voices.id, id))
      .returning();
    return voice;
  }

  async deleteVoice(id: string): Promise<boolean> {
    const result = await db
      .update(voices)
      .set({ isActive: false })
      .where(eq(voices.id, id))
      .returning();
    return result.length > 0;
  }

  async createProcessingJob(job: InsertProcessingJob): Promise<ProcessingJob> {
    const [processingJob] = await db
      .insert(processingJobs)
      .values(job)
      .returning();
    return processingJob;
  }

  async updateProcessingJob(id: string, updates: Partial<ProcessingJob>): Promise<ProcessingJob> {
    const [job] = await db
      .update(processingJobs)
      .set(updates)
      .where(eq(processingJobs.id, id))
      .returning();
    return job;
  }

  async getProcessingJobsByProject(projectId: string): Promise<ProcessingJob[]> {
    return await db
      .select()
      .from(processingJobs)
      .where(eq(processingJobs.projectId, projectId))
      .orderBy(desc(processingJobs.createdAt));
  }

  async getSubscriptionByUser(userId: string): Promise<Subscription | undefined> {
    const [subscription] = await db
      .select()
      .from(subscriptions)
      .where(eq(subscriptions.userId, userId));
    return subscription || undefined;
  }

  async createSubscription(subscription: Omit<Subscription, 'id' | 'createdAt' | 'updatedAt'>): Promise<Subscription> {
    const [newSubscription] = await db
      .insert(subscriptions)
      .values(subscription)
      .returning();
    return newSubscription;
  }

  async updateSubscription(id: string, updates: Partial<Subscription>): Promise<Subscription> {
    const [subscription] = await db
      .update(subscriptions)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(subscriptions.id, id))
      .returning();
    return subscription;
  }

  // Credits and transactions
  async getCreditsTransactionsByUser(userId: string): Promise<CreditsTransaction[]> {
    return await db
      .select()
      .from(creditsTransactions)
      .where(eq(creditsTransactions.userId, userId))
      .orderBy(desc(creditsTransactions.createdAt));
  }

  async createCreditsTransaction(transaction: InsertCreditsTransaction): Promise<CreditsTransaction> {
    const [createdTransaction] = await db
      .insert(creditsTransactions)
      .values(transaction)
      .returning();
    return createdTransaction;
  }

  async getCreditsTransaction(id: string): Promise<CreditsTransaction | undefined> {
    const [transaction] = await db
      .select()
      .from(creditsTransactions)
      .where(eq(creditsTransactions.id, id));
    return transaction || undefined;
  }

  async spendCredits(userId: string, amount: number, reason: string, projectId?: string, processingJobId?: string): Promise<CreditsTransaction> {
    // Input validation
    if (amount <= 0) {
      throw new Error('Amount must be greater than 0');
    }
    if (!userId) {
      throw new Error('User ID is required');
    }
    if (!reason) {
      throw new Error('Reason is required');
    }

    // Use atomic conditional update to prevent race conditions
    return await db.transaction(async (tx) => {
      // Atomic conditional update: only reduce credits if sufficient balance exists
      const updateResult = await tx
        .update(users)
        .set({ 
          credits: sql`COALESCE(credits, 0) - ${amount}`,
          updatedAt: new Date() 
        })
        .where(and(
          eq(users.id, userId),
          sql`COALESCE(credits, 0) >= ${amount}` // Conditional: only update if sufficient credits
        ))
        .returning({ newCredits: users.credits });

      if (updateResult.length === 0) {
        // Check if user exists at all
        const [userExists] = await tx.select({ id: users.id }).from(users).where(eq(users.id, userId));
        if (!userExists) {
          throw new Error('User not found');
        }
        throw new Error('Insufficient credits');
      }

      const balanceAfter = updateResult[0].newCredits ?? 0;
      const balanceBefore = balanceAfter + amount;

      // Create transaction record
      const [transaction] = await tx
        .insert(creditsTransactions)
        .values({
          userId,
          type: 'spend',
          amount: -amount,
          balanceBefore,
          balanceAfter,
          reason,
          projectId,
          processingJobId,
        })
        .returning();

      return transaction;
    });
  }

  async addCredits(userId: string, amount: number, reason: string, stripePaymentIntentId?: string): Promise<CreditsTransaction> {
    // Input validation
    if (amount <= 0) {
      throw new Error('Amount must be greater than 0');
    }
    if (!userId) {
      throw new Error('User ID is required');
    }
    if (!reason) {
      throw new Error('Reason is required');
    }

    // Determine transaction type based on reason
    const transactionType = reason.includes('purchase') ? 'purchase' : 
                           reason.includes('bonus') ? 'bonus' : 
                           reason.includes('refund') ? 'refund' : 'purchase';

    return await db.transaction(async (tx) => {
      // Atomic update to add credits
      const updateResult = await tx
        .update(users)
        .set({ 
          credits: sql`COALESCE(credits, 0) + ${amount}`,
          updatedAt: new Date() 
        })
        .where(eq(users.id, userId))
        .returning({ newCredits: users.credits });

      if (updateResult.length === 0) {
        throw new Error('User not found');
      }

      const balanceAfter = updateResult[0].newCredits ?? 0;
      const balanceBefore = balanceAfter - amount;

      // Create transaction record
      const [transaction] = await tx
        .insert(creditsTransactions)
        .values({
          userId,
          type: transactionType,
          amount,
          balanceBefore,
          balanceAfter,
          reason,
          stripePaymentIntentId,
        })
        .returning();

      return transaction;
    });
  }

  async getUserCreditsBalance(userId: string): Promise<number> {
    if (!userId) {
      throw new Error('User ID is required');
    }
    const [user] = await db.select({ credits: users.credits }).from(users).where(eq(users.id, userId));
    return user?.credits ?? 0;
  }

  // Usage tracking
  async createUsageEvent(event: InsertUsageEvent): Promise<UsageEvent> {
    const [usageEvent] = await db
      .insert(usageEvents)
      .values(event)
      .returning();
    return usageEvent;
  }

  async getUsageEventsByUser(userId: string, limit: number = 100): Promise<UsageEvent[]> {
    return await db
      .select()
      .from(usageEvents)
      .where(eq(usageEvents.userId, userId))
      .orderBy(desc(usageEvents.createdAt))
      .limit(limit);
  }

  async getUsageEventsByProject(projectId: string): Promise<UsageEvent[]> {
    return await db
      .select()
      .from(usageEvents)
      .where(eq(usageEvents.projectId, projectId))
      .orderBy(desc(usageEvents.createdAt));
  }

  // API keys
  async createApiKey(apiKey: InsertApiKey): Promise<ApiKey> {
    const [createdApiKey] = await db
      .insert(apiKeys)
      .values(apiKey)
      .returning();
    return createdApiKey;
  }

  async getApiKeysByUser(userId: string): Promise<ApiKey[]> {
    return await db
      .select()
      .from(apiKeys)
      .where(and(eq(apiKeys.userId, userId), eq(apiKeys.isActive, true)))
      .orderBy(desc(apiKeys.createdAt));
  }

  async getApiKeyByHash(keyHash: string): Promise<ApiKey | undefined> {
    const [apiKey] = await db
      .select()
      .from(apiKeys)
      .where(and(eq(apiKeys.keyHash, keyHash), eq(apiKeys.isActive, true)));
    return apiKey || undefined;
  }

  async updateApiKey(id: string, updates: Partial<ApiKey>): Promise<ApiKey> {
    const [apiKey] = await db
      .update(apiKeys)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(apiKeys.id, id))
      .returning();
    return apiKey;
  }

  async deleteApiKey(id: string): Promise<boolean> {
    const result = await db
      .update(apiKeys)
      .set({ isActive: false, updatedAt: new Date() })
      .where(eq(apiKeys.id, id))
      .returning();
    return result.length > 0;
  }

  // Voice clones implementation
  async createVoiceClone(voiceClone: InsertVoiceClone): Promise<VoiceClone> {
    const [createdVoiceClone] = await db
      .insert(voiceClones)
      .values(voiceClone)
      .returning();
    return createdVoiceClone;
  }

  async updateVoiceClone(id: string, updates: Partial<VoiceClone>): Promise<VoiceClone> {
    const [voiceClone] = await db
      .update(voiceClones)
      .set({ ...updates, updatedAt: new Date() })
      .where(eq(voiceClones.id, id))
      .returning();
    return voiceClone;
  }

  async getVoiceClonesByUser(userId: string): Promise<VoiceClone[]> {
    return await db
      .select()
      .from(voiceClones)
      .where(eq(voiceClones.userId, userId))
      .orderBy(desc(voiceClones.createdAt));
  }

  async getVoiceClone(id: string): Promise<VoiceClone | undefined> {
    const [voiceClone] = await db
      .select()
      .from(voiceClones)
      .where(eq(voiceClones.id, id));
    return voiceClone || undefined;
  }

  // ========================================
  // ADMIN METHODS IMPLEMENTATION
  // ========================================

  // Admin User Management
  async getAllUsers(options: { limit?: number; offset?: number; search?: string; role?: string; isActive?: boolean } = {}): Promise<{ users: User[]; total: number }> {
    const { limit = 50, offset = 0, search, role, isActive } = options;
    
    let query = db.select().from(users);
    const conditions = [];
    
    if (search) {
      conditions.push(sql`(${users.email} ILIKE ${`%${search}%`} OR ${users.username} ILIKE ${`%${search}%`} OR ${users.displayName} ILIKE ${`%${search}%`})`);
    }
    if (role) {
      conditions.push(eq(users.role, role));
    }
    if (isActive !== undefined) {
      conditions.push(eq(users.isActive, isActive));
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }

    const usersData = await query
      .orderBy(desc(users.createdAt))
      .limit(limit)
      .offset(offset);

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)` })
      .from(users)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    return { users: usersData, total: count };
  }

  async getUsersWithAnalytics(timeframe: string = '30d'): Promise<Array<User & { projectCount: number; creditsSpent: number; lastActivity?: Date }>> {
    const timeCondition = sql`${usageEvents.createdAt} >= NOW() - INTERVAL '${sql.raw(timeframe)}'`;
    
    const usersWithStats = await db
      .select({
        ...users,
        projectCount: sql<number>`COALESCE(p.project_count, 0)`,
        creditsSpent: sql<number>`COALESCE(c.credits_spent, 0)`,
        lastActivity: sql<Date>`MAX(u.created_at)`
      })
      .from(users)
      .leftJoin(
        sql`(SELECT user_id, COUNT(*) as project_count FROM projects GROUP BY user_id) p`,
        eq(users.id, sql`p.user_id`)
      )
      .leftJoin(
        sql`(SELECT user_id, SUM(ABS(amount)) as credits_spent FROM credits_transactions WHERE type = 'spend' GROUP BY user_id) c`,
        eq(users.id, sql`c.user_id`)
      )
      .leftJoin(usageEvents, eq(users.id, usageEvents.userId))
      .where(timeCondition)
      .groupBy(users.id)
      .orderBy(desc(users.createdAt));

    return usersWithStats;
  }

  async bulkUpdateUsers(userIds: string[], updates: Partial<User>): Promise<User[]> {
    if (userIds.length === 0) return [];
    
    const updatedUsers = await db
      .update(users)
      .set({ ...updates, updatedAt: new Date() })
      .where(sql`${users.id} = ANY(${userIds})`)
      .returning();

    return updatedUsers;
  }

  async deleteUser(userId: string): Promise<boolean> {
    return await db.transaction(async (tx) => {
      // Soft delete - deactivate user and anonymize data
      const result = await tx
        .update(users)
        .set({
          isActive: false,
          email: `deleted_${userId}@deleted.local`,
          username: `deleted_${userId}`,
          displayName: 'Deleted User',
          updatedAt: new Date()
        })
        .where(eq(users.id, userId))
        .returning();

      return result.length > 0;
    });
  }

  async getUserActivity(userId: string, limit: number = 100): Promise<UsageEvent[]> {
    return await db
      .select()
      .from(usageEvents)
      .where(eq(usageEvents.userId, userId))
      .orderBy(desc(usageEvents.createdAt))
      .limit(limit);
  }

  async getUserFinancials(userId: string): Promise<{ totalSpent: number; creditsBalance: number; subscriptionValue: number }> {
    const [creditsData] = await db
      .select({
        creditsBalance: users.credits,
        totalSpent: sql<number>`COALESCE((SELECT SUM(ABS(amount)) FROM credits_transactions WHERE user_id = ${userId} AND type = 'spend'), 0)`
      })
      .from(users)
      .where(eq(users.id, userId));

    const subscription = await this.getSubscriptionByUser(userId);
    const subscriptionValue = subscription ? 0 : 0; // Will be calculated based on plan

    return {
      totalSpent: creditsData?.totalSpent || 0,
      creditsBalance: creditsData?.creditsBalance || 0,
      subscriptionValue
    };
  }

  // Admin Credits Management
  async getAllCreditsTransactions(options: { limit?: number; offset?: number; userId?: string; type?: string } = {}): Promise<{ transactions: CreditsTransaction[]; total: number }> {
    const { limit = 50, offset = 0, userId, type } = options;
    
    let query = db.select().from(creditsTransactions);
    const conditions = [];
    
    if (userId) {
      conditions.push(eq(creditsTransactions.userId, userId));
    }
    if (type) {
      conditions.push(eq(creditsTransactions.type, type));
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }

    const transactions = await query
      .orderBy(desc(creditsTransactions.createdAt))
      .limit(limit)
      .offset(offset);

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)` })
      .from(creditsTransactions)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    return { transactions, total: count };
  }

  async bulkAddCredits(operations: Array<{ userId: string; amount: number; reason: string }>): Promise<CreditsTransaction[]> {
    const results: CreditsTransaction[] = [];
    
    for (const operation of operations) {
      try {
        const transaction = await this.addCredits(operation.userId, operation.amount, operation.reason);
        results.push(transaction);
      } catch (error) {
        console.error(`Failed to add credits for user ${operation.userId}:`, error);
      }
    }
    
    return results;
  }

  async getCreditsAnalytics(timeframe: string = '30d'): Promise<{ totalSpent: number; totalAdded: number; avgPerUser: number; trends: any[] }> {
    const timeCondition = sql`${creditsTransactions.createdAt} >= NOW() - INTERVAL '${sql.raw(timeframe)}'`;
    
    const [analytics] = await db
      .select({
        totalSpent: sql<number>`COALESCE(SUM(CASE WHEN amount < 0 THEN ABS(amount) ELSE 0 END), 0)`,
        totalAdded: sql<number>`COALESCE(SUM(CASE WHEN amount > 0 THEN amount ELSE 0 END), 0)`,
        avgPerUser: sql<number>`COALESCE(AVG(CASE WHEN amount < 0 THEN ABS(amount) ELSE 0 END), 0)`,
        uniqueUsers: sql<number>`COUNT(DISTINCT user_id)`
      })
      .from(creditsTransactions)
      .where(timeCondition);

    // Generate trends data (simplified for now)
    const trends = []; // Could implement daily/weekly breakdown

    return {
      totalSpent: analytics?.totalSpent || 0,
      totalAdded: analytics?.totalAdded || 0,
      avgPerUser: analytics?.avgPerUser || 0,
      trends
    };
  }

  async getCreditsPackageUsage(): Promise<Array<{ packageId: string; sales: number; revenue: number }>> {
    // Placeholder implementation - would need credits packages integration
    return [];
  }

  // Admin Voices Management
  async getAllVoicesAdmin(): Promise<Voice[]> {
    return await db
      .select()
      .from(voices)
      .orderBy(voices.language, voices.name);
  }

  async getVoiceUsageAnalytics(): Promise<Array<{ voiceId: string; usageCount: number; popularityScore: number }>> {
    const usage = await db
      .select({
        voiceId: captionSegments.voiceId,
        usageCount: sql<number>`COUNT(*)`,
        popularityScore: sql<number>`COUNT(*) * 10` // Simple scoring
      })
      .from(captionSegments)
      .where(sql`${captionSegments.voiceId} IS NOT NULL`)
      .groupBy(captionSegments.voiceId)
      .orderBy(sql`COUNT(*) DESC`);

    return usage.map(u => ({
      voiceId: u.voiceId!,
      usageCount: u.usageCount,
      popularityScore: u.popularityScore
    }));
  }

  async bulkUpdateVoices(voiceIds: string[], updates: Partial<Voice>): Promise<Voice[]> {
    if (voiceIds.length === 0) return [];
    
    const updatedVoices = await db
      .update(voices)
      .set(updates)
      .where(sql`${voices.id} = ANY(${voiceIds})`)
      .returning();

    return updatedVoices;
  }

  async testVoiceQuality(voiceId: string, testText: string): Promise<{ qualityScore: number; issues: string[] }> {
    // Placeholder implementation - would integrate with actual TTS testing
    return {
      qualityScore: Math.random() * 100,
      issues: []
    };
  }

  async getVoicePerformanceMetrics(voiceId: string): Promise<{ avgProcessingTime: number; successRate: number; userRating: number }> {
    // Placeholder implementation - would calculate from actual usage data
    return {
      avgProcessingTime: 2.5,
      successRate: 98.5,
      userRating: 4.2
    };
  }

  // Admin API Management
  async getAllApiKeys(options: { limit?: number; offset?: number; userId?: string; isActive?: boolean } = {}): Promise<{ apiKeys: ApiKey[]; total: number }> {
    const { limit = 50, offset = 0, userId, isActive } = options;
    
    let query = db.select().from(apiKeys);
    const conditions = [];
    
    if (userId) {
      conditions.push(eq(apiKeys.userId, userId));
    }
    if (isActive !== undefined) {
      conditions.push(eq(apiKeys.isActive, isActive));
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }

    const apiKeysData = await query
      .orderBy(desc(apiKeys.createdAt))
      .limit(limit)
      .offset(offset);

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)` })
      .from(apiKeys)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    return { apiKeys: apiKeysData, total: count };
  }

  async getApiUsageAnalytics(timeframe: string = '30d'): Promise<{ totalRequests: number; uniqueUsers: number; topEndpoints: any[] }> {
    // Placeholder implementation - would track API usage from logs
    return {
      totalRequests: 15420,
      uniqueUsers: 342,
      topEndpoints: [
        { endpoint: '/api/projects', requests: 8500 },
        { endpoint: '/api/captions', requests: 4200 },
        { endpoint: '/api/voices', requests: 2720 }
      ]
    };
  }

  async updateApiRateLimit(apiKeyId: string, rateLimit: number): Promise<ApiKey> {
    // Placeholder implementation - would update rate limit configuration
    return await this.updateApiKey(apiKeyId, { permissions: [`rate_limit:${rateLimit}`] });
  }

  async getApiKeyUsageStats(apiKeyId: string): Promise<{ requests: number; lastUsed?: Date; errors: number }> {
    // Placeholder implementation - would track from API logs
    return {
      requests: 1250,
      lastUsed: new Date(),
      errors: 3
    };
  }

  // Admin Subscriptions Management
  async getAllSubscriptions(options: { limit?: number; offset?: number; status?: string; planId?: string } = {}): Promise<{ subscriptions: Subscription[]; total: number }> {
    const { limit = 50, offset = 0, status, planId } = options;
    
    let query = db.select().from(subscriptions);
    const conditions = [];
    
    if (status) {
      conditions.push(eq(subscriptions.status, status));
    }
    if (planId) {
      conditions.push(eq(subscriptions.planId, planId));
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }

    const subscriptionsData = await query
      .orderBy(desc(subscriptions.createdAt))
      .limit(limit)
      .offset(offset);

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)` })
      .from(subscriptions)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    return { subscriptions: subscriptionsData, total: count };
  }

  async getSubscriptionAnalytics(timeframe: string = '30d'): Promise<{ totalRevenue: number; activeSubscriptions: number; churnRate: number; conversionRate: number }> {
    const timeCondition = sql`${subscriptions.createdAt} >= NOW() - INTERVAL '${sql.raw(timeframe)}'`;
    
    const [analytics] = await db
      .select({
        activeSubscriptions: sql<number>`COUNT(CASE WHEN status = 'active' THEN 1 END)`,
        totalSubscriptions: sql<number>`COUNT(*)`
      })
      .from(subscriptions)
      .where(timeCondition);

    return {
      totalRevenue: 45600, // Placeholder - would calculate from Stripe
      activeSubscriptions: analytics?.activeSubscriptions || 0,
      churnRate: 3.2, // Placeholder
      conversionRate: 18.5 // Placeholder
    };
  }

  async bulkUpdateSubscriptions(subscriptionIds: string[], updates: Partial<Subscription>): Promise<Subscription[]> {
    if (subscriptionIds.length === 0) return [];
    
    const updatedSubscriptions = await db
      .update(subscriptions)
      .set({ ...updates, updatedAt: new Date() })
      .where(sql`${subscriptions.id} = ANY(${subscriptionIds})`)
      .returning();

    return updatedSubscriptions;
  }

  async getSubscriptionPaymentHistory(subscriptionId: string): Promise<any[]> {
    // Placeholder - would integrate with Stripe payment history
    return [
      { id: '1', amount: 2999, date: new Date(), status: 'succeeded' },
      { id: '2', amount: 2999, date: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000), status: 'succeeded' }
    ];
  }

  // Admin Project Management
  async getAllProjects(options: { limit?: number; offset?: number; status?: string; userId?: string } = {}): Promise<{ projects: Project[]; total: number }> {
    const { limit = 50, offset = 0, status, userId } = options;
    
    let query = db.select().from(projects);
    const conditions = [];
    
    if (status) {
      conditions.push(eq(projects.status, status));
    }
    if (userId) {
      conditions.push(eq(projects.userId, userId));
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }

    const projectsData = await query
      .orderBy(desc(projects.createdAt))
      .limit(limit)
      .offset(offset);

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)` })
      .from(projects)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    return { projects: projectsData, total: count };
  }

  async getProjectAnalytics(timeframe: string = '30d'): Promise<{ totalProjects: number; avgDuration: number; successRate: number; popularFormats: any[] }> {
    const timeCondition = sql`${projects.createdAt} >= NOW() - INTERVAL '${sql.raw(timeframe)}'`;
    
    const [analytics] = await db
      .select({
        totalProjects: sql<number>`COUNT(*)`,
        avgDuration: sql<number>`AVG(duration)`,
        successRate: sql<number>`COUNT(CASE WHEN status = 'completed' THEN 1 END) * 100.0 / COUNT(*)`
      })
      .from(projects)
      .where(timeCondition);

    return {
      totalProjects: analytics?.totalProjects || 0,
      avgDuration: analytics?.avgDuration || 0,
      successRate: analytics?.successRate || 0,
      popularFormats: [
        { format: 'mp4', count: 1250 },
        { format: 'avi', count: 380 },
        { format: 'mov', count: 220 }
      ]
    };
  }

  async bulkUpdateProjects(projectIds: string[], updates: Partial<Project>): Promise<Project[]> {
    if (projectIds.length === 0) return [];
    
    const updatedProjects = await db
      .update(projects)
      .set({ ...updates, updatedAt: new Date() })
      .where(sql`${projects.id} = ANY(${projectIds})`)
      .returning();

    return updatedProjects;
  }

  async deleteProjects(projectIds: string[]): Promise<boolean> {
    if (projectIds.length === 0) return false;
    
    const result = await db
      .delete(projects)
      .where(sql`${projects.id} = ANY(${projectIds})`)
      .returning({ id: projects.id });

    return result.length > 0;
  }

  async getProjectProcessingMetrics(): Promise<{ avgProcessingTime: number; queueLength: number; failureRate: number }> {
    const [metrics] = await db
      .select({
        queueLength: sql<number>`COUNT(CASE WHEN status = 'processing' THEN 1 END)`,
        failureRate: sql<number>`COUNT(CASE WHEN status = 'failed' THEN 1 END) * 100.0 / COUNT(*)`
      })
      .from(processingJobs);

    return {
      avgProcessingTime: 45.2, // Would calculate from actual processing times
      queueLength: metrics?.queueLength || 0,
      failureRate: metrics?.failureRate || 0
    };
  }

  // Admin Processing Jobs Management
  async getAllProcessingJobs(options: { limit?: number; offset?: number; status?: string; type?: string } = {}): Promise<{ jobs: ProcessingJob[]; total: number }> {
    const { limit = 50, offset = 0, status, type } = options;
    
    let query = db.select().from(processingJobs);
    const conditions = [];
    
    if (status) {
      conditions.push(eq(processingJobs.status, status));
    }
    if (type) {
      conditions.push(eq(processingJobs.type, type));
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }

    const jobsData = await query
      .orderBy(desc(processingJobs.createdAt))
      .limit(limit)
      .offset(offset);

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)` })
      .from(processingJobs)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    return { jobs: jobsData, total: count };
  }

  async getProcessingJobAnalytics(timeframe: string = '30d'): Promise<{ totalJobs: number; avgProcessingTime: number; successRate: number; bottlenecks: any[] }> {
    const timeCondition = sql`${processingJobs.createdAt} >= NOW() - INTERVAL '${sql.raw(timeframe)}'`;
    
    const [analytics] = await db
      .select({
        totalJobs: sql<number>`COUNT(*)`,
        successRate: sql<number>`COUNT(CASE WHEN status = 'completed' THEN 1 END) * 100.0 / COUNT(*)`
      })
      .from(processingJobs)
      .where(timeCondition);

    return {
      totalJobs: analytics?.totalJobs || 0,
      avgProcessingTime: 42.5, // Would calculate from processing times
      successRate: analytics?.successRate || 0,
      bottlenecks: [
        { stage: 'speech_to_text', avgTime: 15.2, queueLength: 5 },
        { stage: 'emotion_analysis', avgTime: 8.7, queueLength: 2 }
      ]
    };
  }

  async retryFailedJobs(jobIds: string[]): Promise<ProcessingJob[]> {
    if (jobIds.length === 0) return [];
    
    const retryJobs = await db
      .update(processingJobs)
      .set({ 
        status: 'pending', 
        progress: 0,
        errorMessage: null
      })
      .where(sql`${processingJobs.id} = ANY(${jobIds}) AND ${processingJobs.status} = 'failed'`)
      .returning();

    return retryJobs;
  }

  async cancelProcessingJobs(jobIds: string[]): Promise<boolean> {
    if (jobIds.length === 0) return false;
    
    const result = await db
      .update(processingJobs)
      .set({ status: 'cancelled' })
      .where(sql`${processingJobs.id} = ANY(${jobIds}) AND ${processingJobs.status} IN ('pending', 'processing')`)
      .returning({ id: processingJobs.id });

    return result.length > 0;
  }

  // Admin Usage Events & Analytics
  async getUsageAnalytics(timeframe: string = '30d', eventType?: string): Promise<{ totalEvents: number; uniqueUsers: number; trends: any[]; breakdown: any[] }> {
    const timeCondition = sql`${usageEvents.createdAt} >= NOW() - INTERVAL '${sql.raw(timeframe)}'`;
    const conditions = [timeCondition];
    
    if (eventType) {
      conditions.push(eq(usageEvents.eventType, eventType));
    }

    const [analytics] = await db
      .select({
        totalEvents: sql<number>`COUNT(*)`,
        uniqueUsers: sql<number>`COUNT(DISTINCT user_id)`
      })
      .from(usageEvents)
      .where(and(...conditions));

    // Generate breakdown by event type
    const breakdown = await db
      .select({
        eventType: usageEvents.eventType,
        count: sql<number>`COUNT(*)`
      })
      .from(usageEvents)
      .where(and(...conditions))
      .groupBy(usageEvents.eventType)
      .orderBy(sql`COUNT(*) DESC`);

    return {
      totalEvents: analytics?.totalEvents || 0,
      uniqueUsers: analytics?.uniqueUsers || 0,
      trends: [], // Would implement daily/weekly trends
      breakdown: breakdown
    };
  }

  async getSystemHealthMetrics(): Promise<{ uptime: number; memoryUsage: number; cpuUsage: number; dbConnections: number; errorRate: number }> {
    // Placeholder implementation - would integrate with actual system monitoring
    return {
      uptime: 99.8,
      memoryUsage: 68.5,
      cpuUsage: 23.2,
      dbConnections: 45,
      errorRate: 0.12
    };
  }

  async getUserEngagementMetrics(): Promise<{ dailyActiveUsers: number; weeklyActiveUsers: number; avgSessionDuration: number; retentionRate: number }> {
    const [dailyUsers] = await db
      .select({ count: sql<number>`COUNT(DISTINCT user_id)` })
      .from(usageEvents)
      .where(sql`${usageEvents.createdAt} >= NOW() - INTERVAL '1 day'`);

    const [weeklyUsers] = await db
      .select({ count: sql<number>`COUNT(DISTINCT user_id)` })
      .from(usageEvents)
      .where(sql`${usageEvents.createdAt} >= NOW() - INTERVAL '7 days'`);

    return {
      dailyActiveUsers: dailyUsers?.count || 0,
      weeklyActiveUsers: weeklyUsers?.count || 0,
      avgSessionDuration: 12.4, // Would calculate from session data
      retentionRate: 78.5 // Would calculate from user retention
    };
  }

  async getRevenueAnalytics(timeframe: string = '30d'): Promise<{ totalRevenue: number; subscriptionRevenue: number; creditsRevenue: number; trends: any[] }> {
    // Placeholder implementation - would integrate with Stripe data
    return {
      totalRevenue: 128450,
      subscriptionRevenue: 89200,
      creditsRevenue: 39250,
      trends: [
        { date: '2024-01-01', revenue: 4200 },
        { date: '2024-01-02', revenue: 4580 }
      ]
    };
  }

  // Admin Security & Audit  
  async createAdminAuditLog(log: { adminUserId: string; action: string; targetType: string; targetId?: string; details?: any; ipAddress?: string; userAgent?: string }): Promise<any> {
    // Would implement admin audit logging table
    const auditLog = {
      id: `audit_${Date.now()}`,
      ...log,
      createdAt: new Date()
    };
    
    console.log('Admin audit log:', auditLog);
    return auditLog;
  }

  async getAdminAuditLogs(options: { limit?: number; offset?: number; adminUserId?: string; action?: string; targetType?: string } = {}): Promise<{ logs: any[]; total: number }> {
    // Placeholder implementation - would query audit logs table
    return {
      logs: [
        { id: '1', adminUserId: 'admin1', action: 'user_update', targetType: 'user', targetId: 'user123', createdAt: new Date() },
        { id: '2', adminUserId: 'admin1', action: 'credits_add', targetType: 'user', targetId: 'user456', createdAt: new Date() }
      ],
      total: 2
    };
  }

  async getSecurityEvents(options: { limit?: number; offset?: number; severity?: string } = {}): Promise<{ events: any[]; total: number }> {
    // Placeholder implementation - would query security events
    return {
      events: [
        { id: '1', type: 'failed_login', severity: 'medium', userId: 'user123', createdAt: new Date() },
        { id: '2', type: 'suspicious_api_usage', severity: 'high', apiKeyId: 'key456', createdAt: new Date() }
      ],
      total: 2
    };
  }

  async getUserLoginHistory(userId: string, limit: number = 50): Promise<any[]> {
    // Placeholder implementation - would track login history
    return [
      { id: '1', userId, ipAddress: '192.168.1.1', userAgent: 'Mozilla/5.0...', createdAt: new Date() },
      { id: '2', userId, ipAddress: '192.168.1.1', userAgent: 'Mozilla/5.0...', createdAt: new Date(Date.now() - 86400000) }
    ];
  }

  // Admin System Configuration
  async getSystemConfiguration(): Promise<{ [key: string]: any }> {
    // Placeholder implementation - would store in config table
    return {
      maxFileSize: '100MB',
      allowedFormats: ['mp4', 'avi', 'mov'],
      processingTimeout: 3600,
      creditsPerMinute: 10,
      featureFlags: {
        emotionAnalysis: true,
        voiceCloning: false,
        advancedEditor: true
      }
    };
  }

  async updateSystemConfiguration(config: { [key: string]: any }): Promise<{ [key: string]: any }> {
    // Placeholder implementation - would update config table
    console.log('Updating system configuration:', config);
    return config;
  }

  async getFeatureFlags(): Promise<{ [key: string]: boolean }> {
    return {
      emotionAnalysis: true,
      voiceCloning: false,
      advancedEditor: true,
      realTimeProcessing: false,
      collaborativeEditing: false
    };
  }

  async updateFeatureFlag(flag: string, enabled: boolean): Promise<boolean> {
    // Placeholder implementation - would update feature flags
    console.log(`Setting feature flag ${flag} to ${enabled}`);
    return true;
  }

  // Admin Support & Maintenance
  async getDatabaseMetrics(): Promise<{ tableStats: any[]; indexUsage: any[]; queryPerformance: any[] }> {
    // Placeholder implementation - would query database stats
    return {
      tableStats: [
        { table: 'users', rows: 12450, size: '145MB' },
        { table: 'projects', rows: 8920, size: '89MB' },
        { table: 'caption_segments', rows: 125340, size: '234MB' }
      ],
      indexUsage: [
        { index: 'users_email_idx', usage: 95.2, size: '12MB' },
        { index: 'projects_user_id_idx', usage: 88.7, size: '8MB' }
      ],
      queryPerformance: [
        { query: 'SELECT * FROM users WHERE email = ?', avgTime: 2.3, calls: 15420 },
        { query: 'SELECT * FROM projects WHERE user_id = ?', avgTime: 8.7, calls: 8950 }
      ]
    };
  }

  async cleanupOldData(options: { older_than_days: number; data_types: string[] }): Promise<{ deleted: number; freed_space: string }> {
    // Placeholder implementation - would perform actual cleanup
    console.log('Cleaning up data older than', options.older_than_days, 'days:', options.data_types);
    return {
      deleted: 1240,
      freed_space: '2.4GB'
    };
  }

  async generateSystemReport(reportType: string): Promise<{ reportId: string; downloadUrl: string; generatedAt: Date }> {
    // Placeholder implementation - would generate actual reports
    const reportId = `report_${Date.now()}`;
    return {
      reportId,
      downloadUrl: `/api/admin/reports/${reportId}/download`,
      generatedAt: new Date()
    };
  }

  // Admin Voice Clone Management
  async getAllVoiceClones(options: { limit?: number; offset?: number; userId?: string; status?: string } = {}): Promise<{ voiceClones: VoiceClone[]; total: number }> {
    const { limit = 50, offset = 0, userId, status } = options;
    
    let query = db.select().from(voiceClones);
    const conditions = [];
    
    if (userId) {
      conditions.push(eq(voiceClones.userId, userId));
    }
    if (status) {
      conditions.push(eq(voiceClones.trainingStatus, status));
    }

    if (conditions.length > 0) {
      query = query.where(and(...conditions));
    }

    const voiceClonesData = await query
      .orderBy(desc(voiceClones.createdAt))
      .limit(limit)
      .offset(offset);

    const [{ count }] = await db
      .select({ count: sql<number>`count(*)` })
      .from(voiceClones)
      .where(conditions.length > 0 ? and(...conditions) : undefined);

    return { voiceClones: voiceClonesData, total: count };
  }

  async getVoiceCloneAnalytics(): Promise<{ totalClones: number; successRate: number; avgTrainingTime: number; storageUsed: string }> {
    const [analytics] = await db
      .select({
        totalClones: sql<number>`COUNT(*)`,
        successRate: sql<number>`COUNT(CASE WHEN training_status = 'completed' THEN 1 END) * 100.0 / COUNT(*)`
      })
      .from(voiceClones);

    return {
      totalClones: analytics?.totalClones || 0,
      successRate: analytics?.successRate || 0,
      avgTrainingTime: 25.4, // Would calculate from actual training times
      storageUsed: '1.2GB' // Would calculate from actual storage
    };
  }

  async bulkUpdateVoiceClones(cloneIds: string[], updates: Partial<VoiceClone>): Promise<VoiceClone[]> {
    if (cloneIds.length === 0) return [];
    
    const updatedClones = await db
      .update(voiceClones)
      .set({ ...updates, updatedAt: new Date() })
      .where(sql`${voiceClones.id} = ANY(${cloneIds})`)
      .returning();

    return updatedClones;
  }

  async deleteVoiceClones(cloneIds: string[]): Promise<boolean> {
    if (cloneIds.length === 0) return false;
    
    const result = await db
      .delete(voiceClones)
      .where(sql`${voiceClones.id} = ANY(${cloneIds})`)
      .returning({ id: voiceClones.id });

    return result.length > 0;
  }
}

export const storage = new DatabaseStorage();
