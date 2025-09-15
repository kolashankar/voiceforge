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
  createCaptionSegment(segment: InsertCaptionSegment): Promise<CaptionSegment>;
  updateCaptionSegment(id: string, updates: Partial<CaptionSegment>): Promise<CaptionSegment>;
  deleteCaptionSegment(id: string): Promise<boolean>;
  
  // Voice management
  getAllVoices(): Promise<Voice[]>;
  getVoicesByLanguage(language: string): Promise<Voice[]>;
  getVoice(id: string): Promise<Voice | undefined>;
  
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

  async deleteCaptionSegment(id: string): Promise<boolean> {
    if (!id) {
      throw new Error('Caption segment ID is required');
    }
    const result = await db.delete(captionSegments).where(eq(captionSegments.id, id)).returning({ id: captionSegments.id });
    return result.length > 0;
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
}

export const storage = new DatabaseStorage();
