import { sql } from "drizzle-orm";
import { pgTable, text, varchar, timestamp, integer, jsonb, boolean, decimal } from "drizzle-orm/pg-core";
import { relations } from "drizzle-orm";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";

export const users = pgTable("users", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  email: text("email").notNull().unique(),
  username: text("username").notNull().unique(),
  displayName: text("display_name"),
  avatar: text("avatar"),
  firebaseUid: text("firebase_uid").unique(),
  stripeCustomerId: text("stripe_customer_id"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  subscriptionPlan: text("subscription_plan").default("free"),
  subscriptionStatus: text("subscription_status").default("inactive"),
  credits: integer("credits").notNull().default(100),
  role: text("role").default("user"), // user, admin, super_admin
  isActive: boolean("is_active").default(true),
  lastLoginAt: timestamp("last_login_at"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const projects = pgTable("projects", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  title: text("title").notNull(),
  description: text("description"),
  sourceLanguage: text("source_language").notNull(),
  targetLanguage: text("target_language").notNull(),
  status: text("status").default("draft"), // draft, processing, completed, error
  videoUrl: text("video_url"),
  audioUrl: text("audio_url"),
  duration: integer("duration"), // in seconds
  processingProgress: integer("processing_progress").default(0),
  emotionAnalysisData: jsonb("emotion_analysis_data"),
  settings: jsonb("settings"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const captionSegments = pgTable("caption_segments", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull().references(() => projects.id),
  startTime: decimal("start_time", { precision: 10, scale: 3 }).notNull(),
  endTime: decimal("end_time", { precision: 10, scale: 3 }).notNull(),
  originalText: text("original_text").notNull(),
  translatedText: text("translated_text"),
  emotionType: text("emotion_type"), // happy, sad, neutral, excited, angry
  emotionConfidence: decimal("emotion_confidence", { precision: 5, scale: 2 }),
  voiceId: text("voice_id"),
  voiceName: text("voice_name"),
  prosodySettings: jsonb("prosody_settings"), // pitch, speed, energy
  audioUrl: text("audio_url"),
  isProcessed: boolean("is_processed").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const voices = pgTable("voices", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  gender: text("gender").notNull(),
  language: text("language").notNull(),
  accent: text("accent"),
  description: text("description"),
  previewUrl: text("preview_url"),
  googleVoiceId: text("google_voice_id"),
  isActive: boolean("is_active").default(true),
  voiceType: text("voice_type").default("standard"), // standard, premium, custom
  emotionCapabilities: text("emotion_capabilities").array().default(['neutral']),
  pitchRange: jsonb("pitch_range"), // {min: -20, max: 20}
  speedRange: jsonb("speed_range"), // {min: 0.25, max: 4.0}
  waveformSignature: text("waveform_signature"), // unique voice fingerprint
  prosodyFeatures: jsonb("prosody_features"), // voice characteristics
  createdAt: timestamp("created_at").defaultNow(),
});

export const processingJobs = pgTable("processing_jobs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull().references(() => projects.id),
  type: text("type").notNull(), // speech_to_text, translation, text_to_speech, emotion_analysis, video_synthesis
  status: text("status").default("pending"), // pending, processing, completed, failed
  progress: integer("progress").default(0),
  result: jsonb("result"),
  errorMessage: text("error_message"),
  startedAt: timestamp("started_at"),
  completedAt: timestamp("completed_at"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const subscriptions = pgTable("subscriptions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  planId: text("plan_id").notNull(),
  planName: text("plan_name").notNull(),
  status: text("status").notNull(),
  currentPeriodStart: timestamp("current_period_start"),
  currentPeriodEnd: timestamp("current_period_end"),
  stripeSubscriptionId: text("stripe_subscription_id"),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const creditsTransactions = pgTable("credits_transactions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  type: text("type").notNull(), // purchase, spend, refund, bonus
  amount: integer("amount").notNull(), // positive for credits added, negative for credits spent
  balanceBefore: integer("balance_before").notNull(),
  balanceAfter: integer("balance_after").notNull(),
  reason: text("reason").notNull(), // speech_processing, translation, voice_synthesis, subscription_bonus
  projectId: varchar("project_id").references(() => projects.id),
  processingJobId: varchar("processing_job_id").references(() => processingJobs.id),
  stripePaymentIntentId: text("stripe_payment_intent_id"),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const usageEvents = pgTable("usage_events", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  projectId: varchar("project_id").references(() => projects.id), // Added for reliable project-level linkage
  eventType: text("event_type").notNull(), // video_upload, speech_to_text, translation, text_to_speech, video_export
  resourceType: text("resource_type").notNull(), // project, caption_segment, processing_job
  resourceId: varchar("resource_id").notNull(),
  creditsUsed: integer("credits_used").default(0),
  duration: integer("duration"), // in seconds for time-based operations
  fileSize: integer("file_size"), // in bytes for file operations
  details: jsonb("details"),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const apiKeys = pgTable("api_keys", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  name: text("name").notNull(),
  keyHash: text("key_hash").notNull().unique(), // stored as hash for security
  prefix: text("prefix").notNull(), // first 8 chars for display
  permissions: jsonb("permissions"), // array of permissions: ["projects:read", "projects:write", "credits:read"]
  lastUsedAt: timestamp("last_used_at"),
  expiresAt: timestamp("expires_at"),
  isActive: boolean("is_active").default(true),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Enhanced Audio Processing and Waveform Management
export const audioWaveforms = pgTable("audio_waveforms", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull().references(() => projects.id),
  captionSegmentId: varchar("caption_segment_id").references(() => captionSegments.id),
  originalWaveformData: jsonb("original_waveform_data"), // original audio waveform
  processedWaveformData: jsonb("processed_waveform_data"), // processed audio waveform
  pitchData: jsonb("pitch_data"), // pitch analysis data
  emotionWaveformMapping: jsonb("emotion_waveform_mapping"), // emotion to waveform correlation
  preservationSettings: jsonb("preservation_settings"), // settings for maintaining waveform characteristics
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Enhanced Emotion Analysis
export const emotionAnalytics = pgTable("emotion_analytics", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull().references(() => projects.id),
  captionSegmentId: varchar("caption_segment_id").references(() => captionSegments.id),
  detectedEmotions: jsonb("detected_emotions"), // array of emotions with confidence scores
  emotionIntensity: decimal("emotion_intensity", { precision: 5, scale: 2 }),
  emotionTransition: jsonb("emotion_transition"), // how emotion changes over time
  voiceCompatibility: jsonb("voice_compatibility"), // which voices work best for this emotion
  prosodyRecommendations: jsonb("prosody_recommendations"), // recommended pitch, speed, tone
  createdAt: timestamp("created_at").defaultNow(),
});

// Advanced Voice Cloning and Synthesis
export const voiceClones = pgTable("voice_clones", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").notNull().references(() => users.id),
  name: text("name").notNull(),
  sourceAudioUrl: text("source_audio_url").notNull(),
  voiceModelData: jsonb("voice_model_data"), // trained voice model
  emotionCapabilities: text("emotion_capabilities").array(),
  cloneQuality: text("clone_quality").default("standard"), // standard, high, premium
  trainingStatus: text("training_status").default("pending"), // pending, training, completed, failed
  isPublic: boolean("is_public").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Video Timeline and Editing Engine
export const videoTimelines = pgTable("video_timelines", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull().references(() => projects.id),
  timelineData: jsonb("timeline_data"), // complete timeline structure
  layers: jsonb("layers"), // video, audio, caption layers
  transitions: jsonb("transitions"), // scene transitions
  effects: jsonb("effects"), // applied effects
  synchronizationSettings: jsonb("synchronization_settings"), // sync preferences
  renderSettings: jsonb("render_settings"), // export settings
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Credits and Billing Engine
export const creditsPackages = pgTable("credits_packages", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  credits: integer("credits").notNull(),
  price: decimal("price", { precision: 10, scale: 2 }).notNull(),
  discountPercentage: decimal("discount_percentage", { precision: 5, scale: 2 }).default('0'),
  isActive: boolean("is_active").default(true),
  stripePriceId: text("stripe_price_id"),
  createdAt: timestamp("created_at").defaultNow(),
});

// Advanced Analytics and Monitoring
export const performanceMetrics = pgTable("performance_metrics", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").references(() => projects.id),
  metricType: text("metric_type").notNull(), // processing_time, quality_score, user_satisfaction
  metricValue: decimal("metric_value", { precision: 10, scale: 3 }).notNull(),
  metadata: jsonb("metadata"), // additional metric data
  timestamp: timestamp("timestamp").defaultNow(),
});

// Real-time Collaboration
export const collaborationSessions = pgTable("collaboration_sessions", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  projectId: varchar("project_id").notNull().references(() => projects.id),
  userId: varchar("user_id").notNull().references(() => users.id),
  sessionType: text("session_type").notNull(), // editing, reviewing, commenting
  isActive: boolean("is_active").default(true),
  lastActivity: timestamp("last_activity").defaultNow(),
  createdAt: timestamp("created_at").defaultNow(),
});

// Advanced Template System
export const projectTemplates = pgTable("project_templates", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull(),
  description: text("description"),
  category: text("category").notNull(), // educational, entertainment, business, etc.
  templateData: jsonb("template_data"), // template configuration
  previewUrl: text("preview_url"),
  isPublic: boolean("is_public").default(false),
  userId: varchar("user_id").references(() => users.id), // template creator
  usageCount: integer("usage_count").default(0),
  createdAt: timestamp("created_at").defaultNow(),
});

// Admin Management Tables
export const adminAuditLogs = pgTable("admin_audit_logs", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  adminUserId: varchar("admin_user_id").notNull().references(() => users.id),
  action: text("action").notNull(),
  targetType: text("target_type").notNull(), // user, project, voice, credits, etc.
  targetId: varchar("target_id"),
  details: jsonb("details"),
  ipAddress: text("ip_address"),
  userAgent: text("user_agent"),
  createdAt: timestamp("created_at").defaultNow(),
});

export const systemConfig = pgTable("system_config", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  key: text("key").notNull().unique(),
  value: jsonb("value").notNull(),
  description: text("description"),
  category: text("category").default("general"),
  isPublic: boolean("is_public").default(false),
  updatedBy: varchar("updated_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const featureFlags = pgTable("feature_flags", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  name: text("name").notNull().unique(),
  description: text("description"),
  isEnabled: boolean("is_enabled").default(false),
  rolloutPercentage: integer("rollout_percentage").default(0),
  conditions: jsonb("conditions"), // user segments, A/B test conditions
  createdBy: varchar("created_by").references(() => users.id),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

export const systemAlerts = pgTable("system_alerts", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  type: text("type").notNull(), // error, warning, info, maintenance
  title: text("title").notNull(),
  message: text("message").notNull(),
  severity: text("severity").default("medium"), // low, medium, high, critical
  isActive: boolean("is_active").default(true),
  isResolved: boolean("is_resolved").default(false),
  metadata: jsonb("metadata"),
  createdAt: timestamp("created_at").defaultNow(),
  resolvedAt: timestamp("resolved_at"),
});

export const apiRateLimits = pgTable("api_rate_limits", {
  id: varchar("id").primaryKey().default(sql`gen_random_uuid()`),
  userId: varchar("user_id").references(() => users.id),
  endpoint: text("endpoint").notNull(),
  requestCount: integer("request_count").default(0),
  windowStart: timestamp("window_start").defaultNow(),
  isBlocked: boolean("is_blocked").default(false),
  createdAt: timestamp("created_at").defaultNow(),
  updatedAt: timestamp("updated_at").defaultNow(),
});

// Relations
export const usersRelations = relations(users, ({ many }) => ({
  projects: many(projects),
  subscriptions: many(subscriptions),
  creditsTransactions: many(creditsTransactions),
  usageEvents: many(usageEvents),
  apiKeys: many(apiKeys),
}));

export const projectsRelations = relations(projects, ({ one, many }) => ({
  user: one(users, {
    fields: [projects.userId],
    references: [users.id],
  }),
  captionSegments: many(captionSegments),
  processingJobs: many(processingJobs),
}));

export const captionSegmentsRelations = relations(captionSegments, ({ one }) => ({
  project: one(projects, {
    fields: [captionSegments.projectId],
    references: [projects.id],
  }),
}));

export const processingJobsRelations = relations(processingJobs, ({ one }) => ({
  project: one(projects, {
    fields: [processingJobs.projectId],
    references: [projects.id],
  }),
}));

export const subscriptionsRelations = relations(subscriptions, ({ one }) => ({
  user: one(users, {
    fields: [subscriptions.userId],
    references: [users.id],
  }),
}));

export const creditsTransactionsRelations = relations(creditsTransactions, ({ one }) => ({
  user: one(users, {
    fields: [creditsTransactions.userId],
    references: [users.id],
  }),
  project: one(projects, {
    fields: [creditsTransactions.projectId],
    references: [projects.id],
  }),
  processingJob: one(processingJobs, {
    fields: [creditsTransactions.processingJobId],
    references: [processingJobs.id],
  }),
}));

export const usageEventsRelations = relations(usageEvents, ({ one }) => ({
  user: one(users, {
    fields: [usageEvents.userId],
    references: [users.id],
  }),
  project: one(projects, {
    fields: [usageEvents.projectId],
    references: [projects.id],
  }),
}));

export const apiKeysRelations = relations(apiKeys, ({ one }) => ({
  user: one(users, {
    fields: [apiKeys.userId],
    references: [users.id],
  }),
}));

// Enhanced Relations
export const audioWaveformsRelations = relations(audioWaveforms, ({ one }) => ({
  project: one(projects, {
    fields: [audioWaveforms.projectId],
    references: [projects.id],
  }),
  captionSegment: one(captionSegments, {
    fields: [audioWaveforms.captionSegmentId],
    references: [captionSegments.id],
  }),
}));

export const emotionAnalyticsRelations = relations(emotionAnalytics, ({ one }) => ({
  project: one(projects, {
    fields: [emotionAnalytics.projectId],
    references: [projects.id],
  }),
  captionSegment: one(captionSegments, {
    fields: [emotionAnalytics.captionSegmentId],
    references: [captionSegments.id],
  }),
}));

export const voiceClonesRelations = relations(voiceClones, ({ one }) => ({
  user: one(users, {
    fields: [voiceClones.userId],
    references: [users.id],
  }),
}));

export const videoTimelinesRelations = relations(videoTimelines, ({ one }) => ({
  project: one(projects, {
    fields: [videoTimelines.projectId],
    references: [projects.id],
  }),
}));

export const collaborationSessionsRelations = relations(collaborationSessions, ({ one }) => ({
  project: one(projects, {
    fields: [collaborationSessions.projectId],
    references: [projects.id],
  }),
  user: one(users, {
    fields: [collaborationSessions.userId],
    references: [users.id],
  }),
}));

export const projectTemplatesRelations = relations(projectTemplates, ({ one }) => ({
  user: one(users, {
    fields: [projectTemplates.userId],
    references: [users.id],
  }),
}));

// Insert schemas
export const insertUserSchema = createInsertSchema(users).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertProjectSchema = createInsertSchema(projects).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertCaptionSegmentSchema = createInsertSchema(captionSegments).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertProcessingJobSchema = createInsertSchema(processingJobs).omit({
  id: true,
  createdAt: true,
});

export const insertCreditsTransactionSchema = createInsertSchema(creditsTransactions).omit({
  id: true,
  createdAt: true,
});

export const insertUsageEventSchema = createInsertSchema(usageEvents).omit({
  id: true,
  createdAt: true,
});

export const insertApiKeySchema = createInsertSchema(apiKeys).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

// Enhanced Insert Schemas
export const insertAudioWaveformSchema = createInsertSchema(audioWaveforms).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertEmotionAnalyticsSchema = createInsertSchema(emotionAnalytics).omit({
  id: true,
  createdAt: true,
});

export const insertVoiceCloneSchema = createInsertSchema(voiceClones).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertVideoTimelineSchema = createInsertSchema(videoTimelines).omit({
  id: true,
  createdAt: true,
  updatedAt: true,
});

export const insertCreditsPackageSchema = createInsertSchema(creditsPackages).omit({
  id: true,
  createdAt: true,
});

export const insertPerformanceMetricSchema = createInsertSchema(performanceMetrics).omit({
  id: true,
  timestamp: true,
});

export const insertCollaborationSessionSchema = createInsertSchema(collaborationSessions).omit({
  id: true,
  createdAt: true,
});

export const insertProjectTemplateSchema = createInsertSchema(projectTemplates).omit({
  id: true,
  createdAt: true,
});

// Types
export type User = typeof users.$inferSelect;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type Project = typeof projects.$inferSelect;
export type InsertProject = z.infer<typeof insertProjectSchema>;
export type CaptionSegment = typeof captionSegments.$inferSelect;
export type InsertCaptionSegment = z.infer<typeof insertCaptionSegmentSchema>;
export type Voice = typeof voices.$inferSelect;
export type ProcessingJob = typeof processingJobs.$inferSelect;
export type InsertProcessingJob = z.infer<typeof insertProcessingJobSchema>;
export type Subscription = typeof subscriptions.$inferSelect;
export type CreditsTransaction = typeof creditsTransactions.$inferSelect;
export type InsertCreditsTransaction = z.infer<typeof insertCreditsTransactionSchema>;
export type UsageEvent = typeof usageEvents.$inferSelect;
export type InsertUsageEvent = z.infer<typeof insertUsageEventSchema>;
export type ApiKey = typeof apiKeys.$inferSelect;
export type InsertApiKey = z.infer<typeof insertApiKeySchema>;

// Enhanced Types
export type AudioWaveform = typeof audioWaveforms.$inferSelect;
export type InsertAudioWaveform = z.infer<typeof insertAudioWaveformSchema>;
export type EmotionAnalytics = typeof emotionAnalytics.$inferSelect;
export type InsertEmotionAnalytics = z.infer<typeof insertEmotionAnalyticsSchema>;
export type VoiceClone = typeof voiceClones.$inferSelect;
export type InsertVoiceClone = z.infer<typeof insertVoiceCloneSchema>;
export type VideoTimeline = typeof videoTimelines.$inferSelect;
export type InsertVideoTimeline = z.infer<typeof insertVideoTimelineSchema>;
export type CreditsPackage = typeof creditsPackages.$inferSelect;
export type InsertCreditsPackage = z.infer<typeof insertCreditsPackageSchema>;
export type PerformanceMetric = typeof performanceMetrics.$inferSelect;
export type InsertPerformanceMetric = z.infer<typeof insertPerformanceMetricSchema>;
export type CollaborationSession = typeof collaborationSessions.$inferSelect;
export type InsertCollaborationSession = z.infer<typeof insertCollaborationSessionSchema>;
export type ProjectTemplate = typeof projectTemplates.$inferSelect;
export type InsertProjectTemplate = z.infer<typeof insertProjectTemplateSchema>;
