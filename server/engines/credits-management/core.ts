import { storage } from "../../storage";
import Stripe from "stripe";
import type { 
  CreditsTransaction, 
  InsertCreditsTransaction, 
  CreditsPackage,
  InsertCreditsPackage,
  User
} from "@shared/schema";

export interface CreditsCost {
  speechToText: number; // credits per minute
  translation: number; // credits per 100 words
  textToSpeech: number; // credits per 100 characters
  voiceCloning: number; // credits per voice clone
  emotionAnalysis: number; // credits per minute
  videoExport: number; // credits per minute
  premiumVoices: number; // additional credits for premium voices
}

export interface SubscriptionBenefit {
  monthlyCredits: number;
  rolloverLimit: number; // max credits that can rollover
  premiumVoicesIncluded: boolean;
  priorityProcessing: boolean;
  advancedFeatures: boolean;
  apiAccess: boolean;
}

export interface UsageQuota {
  dailyLimit: number;
  monthlyLimit: number;
  projectLimit: number;
  voiceCloneLimit: number;
}

export class CreditsManagementEngine {
  private stripe: Stripe | null = null;
  
  // Credit costs for different operations
  private readonly creditsCosts: CreditsCost = {
    speechToText: 10, // 10 credits per minute
    translation: 5, // 5 credits per 100 words
    textToSpeech: 8, // 8 credits per 100 characters
    voiceCloning: 500, // 500 credits per voice clone
    emotionAnalysis: 3, // 3 credits per minute
    videoExport: 15, // 15 credits per minute
    premiumVoices: 3 // additional 3 credits for premium voices
  };

  // Subscription benefits by plan
  private readonly subscriptionBenefits: Map<string, SubscriptionBenefit> = new Map([
    ['free', {
      monthlyCredits: 100,
      rolloverLimit: 50,
      premiumVoicesIncluded: false,
      priorityProcessing: false,
      advancedFeatures: false,
      apiAccess: false
    }],
    ['starter', {
      monthlyCredits: 1000,
      rolloverLimit: 500,
      premiumVoicesIncluded: false,
      priorityProcessing: false,
      advancedFeatures: true,
      apiAccess: true
    }],
    ['professional', {
      monthlyCredits: 5000,
      rolloverLimit: 2500,
      premiumVoicesIncluded: true,
      priorityProcessing: true,
      advancedFeatures: true,
      apiAccess: true
    }],
    ['enterprise', {
      monthlyCredits: 20000,
      rolloverLimit: 10000,
      premiumVoicesIncluded: true,
      priorityProcessing: true,
      advancedFeatures: true,
      apiAccess: true
    }]
  ]);

  // Usage quotas by plan
  private readonly usageQuotas: Map<string, UsageQuota> = new Map([
    ['free', {
      dailyLimit: 50,
      monthlyLimit: 100,
      projectLimit: 3,
      voiceCloneLimit: 0
    }],
    ['starter', {
      dailyLimit: 200,
      monthlyLimit: 1000,
      projectLimit: 25,
      voiceCloneLimit: 2
    }],
    ['professional', {
      dailyLimit: 1000,
      monthlyLimit: 5000,
      projectLimit: 100,
      voiceCloneLimit: 10
    }],
    ['enterprise', {
      dailyLimit: 5000,
      monthlyLimit: 20000,
      projectLimit: -1, // unlimited
      voiceCloneLimit: 50
    }]
  ]);

  constructor() {
    if (process.env.STRIPE_SECRET_KEY) {
      this.stripe = new Stripe(process.env.STRIPE_SECRET_KEY, {
        apiVersion: "2025-08-27.basil",
      });
    }
    this.initializeCreditsPackages();
  }

  private async initializeCreditsPackages(): Promise<void> {
    try {
      // Check if packages already exist
      const existingPackages = await storage.getAllCreditsPackages();
      if (existingPackages.length > 0) return;

      // Create default credit packages
      const packages = [
        {
          name: 'Starter Pack',
          description: '500 credits for basic usage',
          credits: 500,
          price: '9.99',
          discountPercentage: '0',
          isActive: true,
          stripePriceId: process.env.STRIPE_STARTER_PACK_PRICE_ID || null
        },
        {
          name: 'Professional Pack',
          description: '2500 credits with 20% bonus',
          credits: 2500,
          price: '39.99',
          discountPercentage: '20',
          isActive: true,
          stripePriceId: process.env.STRIPE_PROFESSIONAL_PACK_PRICE_ID || null
        },
        {
          name: 'Enterprise Pack',
          description: '10000 credits with 30% bonus',
          credits: 10000,
          price: '149.99',
          discountPercentage: '30',
          isActive: true,
          stripePriceId: process.env.STRIPE_ENTERPRISE_PACK_PRICE_ID || null
        },
        {
          name: 'Mega Pack',
          description: '25000 credits with 40% bonus',
          credits: 25000,
          price: '299.99',
          discountPercentage: '40',
          isActive: true,
          stripePriceId: process.env.STRIPE_MEGA_PACK_PRICE_ID || null
        }
      ];

      for (const packageData of packages) {
        await storage.createCreditsPackage(packageData);
      }
    } catch (error) {
      console.error('Failed to initialize credits packages:', error);
    }
  }

  async calculateOperationCost(
    operation: keyof CreditsCost,
    amount: number,
    isPremiumVoice: boolean = false
  ): Promise<number> {
    let baseCost = 0;

    switch (operation) {
      case 'speechToText':
      case 'emotionAnalysis':
      case 'videoExport':
        baseCost = Math.ceil(amount) * this.creditsCosts[operation];
        break;
      case 'translation':
        baseCost = Math.ceil(amount / 100) * this.creditsCosts[operation];
        break;
      case 'textToSpeech':
        baseCost = Math.ceil(amount / 100) * this.creditsCosts[operation];
        if (isPremiumVoice) {
          baseCost += Math.ceil(amount / 100) * this.creditsCosts.premiumVoices;
        }
        break;
      case 'voiceCloning':
        baseCost = this.creditsCosts[operation];
        break;
    }

    return baseCost;
  }

  async checkUserQuota(
    userId: string,
    operation: keyof CreditsCost,
    amount: number
  ): Promise<{ 
    canProceed: boolean; 
    quotaStatus: any; 
    requiredCredits: number 
  }> {
    const user = await storage.getUser(userId);
    if (!user) {
      throw new Error('User not found');
    }

    const userPlan = user.subscriptionPlan || 'free';
    const quota = this.usageQuotas.get(userPlan);
    const requiredCredits = await this.calculateOperationCost(operation, amount);

    if (!quota) {
      throw new Error(`Invalid subscription plan: ${userPlan}`);
    }

    // Check credit balance
    const currentBalance = await storage.getUserCreditsBalance(userId);
    if (currentBalance < requiredCredits) {
      return {
        canProceed: false,
        quotaStatus: {
          reason: 'insufficient_credits',
          currentBalance,
          requiredCredits,
          shortage: requiredCredits - currentBalance
        },
        requiredCredits
      };
    }

    // Check daily usage
    const dailyUsage = await this.getDailyUsage(userId);
    if (quota.dailyLimit > 0 && dailyUsage + requiredCredits > quota.dailyLimit) {
      return {
        canProceed: false,
        quotaStatus: {
          reason: 'daily_limit_exceeded',
          dailyUsage,
          dailyLimit: quota.dailyLimit,
          requiredCredits
        },
        requiredCredits
      };
    }

    // Check monthly usage
    const monthlyUsage = await this.getMonthlyUsage(userId);
    if (quota.monthlyLimit > 0 && monthlyUsage + requiredCredits > quota.monthlyLimit) {
      return {
        canProceed: false,
        quotaStatus: {
          reason: 'monthly_limit_exceeded',
          monthlyUsage,
          monthlyLimit: quota.monthlyLimit,
          requiredCredits
        },
        requiredCredits
      };
    }

    return {
      canProceed: true,
      quotaStatus: {
        dailyUsage,
        monthlyUsage,
        currentBalance,
        quotaRemaining: {
          daily: quota.dailyLimit - dailyUsage,
          monthly: quota.monthlyLimit - monthlyUsage
        }
      },
      requiredCredits
    };
  }

  async spendCreditsForOperation(
    userId: string,
    operation: keyof CreditsCost,
    amount: number,
    projectId?: string,
    processingJobId?: string,
    isPremiumVoice: boolean = false
  ): Promise<CreditsTransaction> {
    // Check quota and balance
    const quotaCheck = await this.checkUserQuota(userId, operation, amount);
    if (!quotaCheck.canProceed) {
      throw new Error(`Operation not allowed: ${quotaCheck.quotaStatus.reason}`);
    }

    const requiredCredits = await this.calculateOperationCost(operation, amount, isPremiumVoice);
    const operationDescription = this.getOperationDescription(operation, amount, isPremiumVoice);

    // Spend credits
    const transaction = await storage.spendCredits(
      userId,
      requiredCredits,
      operationDescription,
      projectId,
      processingJobId
    );

    // Log usage event
    await storage.createUsageEvent({
      userId,
      projectId,
      eventType: operation,
      resourceType: 'processing_job',
      resourceId: processingJobId || '',
      creditsUsed: requiredCredits,
      duration: operation.includes('minute') ? Math.ceil(amount) : null,
      fileSize: null,
      details: {
        operation,
        amount,
        isPremiumVoice,
        unitCost: this.creditsCosts[operation]
      }
    });

    return transaction;
  }

  private getOperationDescription(
    operation: keyof CreditsCost,
    amount: number,
    isPremiumVoice: boolean
  ): string {
    const descriptions = {
      speechToText: `Speech-to-text processing (${Math.ceil(amount)} minutes)`,
      translation: `Text translation (${Math.ceil(amount)} words)`,
      textToSpeech: `Text-to-speech synthesis (${Math.ceil(amount)} characters)${isPremiumVoice ? ' - Premium Voice' : ''}`,
      voiceCloning: 'Voice cloning service',
      emotionAnalysis: `Emotion analysis (${Math.ceil(amount)} minutes)`,
      videoExport: `Video export (${Math.ceil(amount)} minutes)`,
      premiumVoices: 'Premium voice access'
    };

    return descriptions[operation];
  }

  async purchaseCredits(
    userId: string,
    packageId: string,
    paymentMethodId?: string
  ): Promise<{ 
    transaction: CreditsTransaction; 
    paymentIntent?: any 
  }> {
    const user = await storage.getUser(userId);
    if (!user) {
      throw new Error('User not found');
    }

    const creditsPackage = await storage.getCreditsPackage(packageId);
    if (!creditsPackage || !creditsPackage.isActive) {
      throw new Error('Credits package not found or inactive');
    }

    let paymentIntent = null;
    
    if (this.stripe && creditsPackage.stripePriceId) {
      // Process payment with Stripe
      const customer = await this.getOrCreateStripeCustomer(user);
      
      paymentIntent = await this.stripe.paymentIntents.create({
        amount: Math.round(parseFloat(creditsPackage.price) * 100),
        currency: 'usd',
        customer: customer.id,
        payment_method: paymentMethodId,
        confirmation_method: 'manual',
        confirm: true,
        metadata: {
          userId: user.id,
          packageId: creditsPackage.id,
          credits: creditsPackage.credits.toString()
        }
      });

      if (paymentIntent.status !== 'succeeded') {
        throw new Error('Payment failed');
      }
    }

    // Add credits to user account
    const transaction = await storage.addCredits(
      userId,
      creditsPackage.credits,
      `Credits purchase - ${creditsPackage.name}`,
      paymentIntent?.id
    );

    return { transaction, paymentIntent };
  }

  async grantSubscriptionCredits(
    userId: string,
    subscriptionPlan: string
  ): Promise<CreditsTransaction> {
    const benefits = this.subscriptionBenefits.get(subscriptionPlan);
    if (!benefits) {
      throw new Error(`Invalid subscription plan: ${subscriptionPlan}`);
    }

    return await storage.addCredits(
      userId,
      benefits.monthlyCredits,
      `Monthly subscription credits - ${subscriptionPlan} plan`
    );
  }

  async handleCreditRollover(userId: string): Promise<void> {
    const user = await storage.getUser(userId);
    if (!user) return;

    const benefits = this.subscriptionBenefits.get(user.subscriptionPlan || 'free');
    if (!benefits) return;

    const currentBalance = await storage.getUserCreditsBalance(userId);
    
    if (currentBalance > benefits.rolloverLimit) {
      // Reduce credits to rollover limit
      const excessCredits = currentBalance - benefits.rolloverLimit;
      await storage.spendCredits(
        userId,
        excessCredits,
        'Credit rollover adjustment - excess credits expired'
      );
    }
  }

  async getUserCreditsReport(userId: string): Promise<{
    currentBalance: number;
    subscriptionPlan: string;
    monthlyAllowance: number;
    rolloverLimit: number;
    dailyUsage: number;
    monthlyUsage: number;
    recentTransactions: CreditsTransaction[];
    quotaStatus: any;
  }> {
    const user = await storage.getUser(userId);
    if (!user) {
      throw new Error('User not found');
    }

    const currentBalance = await storage.getUserCreditsBalance(userId);
    const benefits = this.subscriptionBenefits.get(user.subscriptionPlan || 'free')!;
    const quota = this.usageQuotas.get(user.subscriptionPlan || 'free')!;
    const dailyUsage = await this.getDailyUsage(userId);
    const monthlyUsage = await this.getMonthlyUsage(userId);
    const recentTransactions = await storage.getCreditsTransactionsByUser(userId);

    return {
      currentBalance,
      subscriptionPlan: user.subscriptionPlan || 'free',
      monthlyAllowance: benefits.monthlyCredits,
      rolloverLimit: benefits.rolloverLimit,
      dailyUsage,
      monthlyUsage,
      recentTransactions: recentTransactions.slice(0, 10),
      quotaStatus: {
        dailyRemaining: Math.max(0, quota.dailyLimit - dailyUsage),
        monthlyRemaining: Math.max(0, quota.monthlyLimit - monthlyUsage),
        hasAdvancedFeatures: benefits.advancedFeatures,
        hasPriorityProcessing: benefits.priorityProcessing,
        hasApiAccess: benefits.apiAccess
      }
    };
  }

  async getAvailableCreditsPackages(): Promise<CreditsPackage[]> {
    return await storage.getAllCreditsPackages();
  }

  private async getDailyUsage(userId: string): Promise<number> {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const transactions = await storage.getCreditsTransactionsByUser(userId);
    return transactions
      .filter(t => 
        t.type === 'spend' && 
        new Date(t.createdAt) >= today
      )
      .reduce((sum, t) => sum + Math.abs(t.amount), 0);
  }

  private async getMonthlyUsage(userId: string): Promise<number> {
    const thisMonth = new Date();
    thisMonth.setDate(1);
    thisMonth.setHours(0, 0, 0, 0);
    
    const transactions = await storage.getCreditsTransactionsByUser(userId);
    return transactions
      .filter(t => 
        t.type === 'spend' && 
        new Date(t.createdAt) >= thisMonth
      )
      .reduce((sum, t) => sum + Math.abs(t.amount), 0);
  }

  private async getOrCreateStripeCustomer(user: User): Promise<any> {
    if (user.stripeCustomerId && this.stripe) {
      try {
        return await this.stripe.customers.retrieve(user.stripeCustomerId);
      } catch (error) {
        // Customer doesn't exist, create new one
      }
    }

    if (!this.stripe) {
      throw new Error('Stripe not configured');
    }

    const customer = await this.stripe.customers.create({
      email: user.email,
      name: user.displayName || user.username,
      metadata: {
        userId: user.id
      }
    });

    // Update user with Stripe customer ID
    await storage.updateUser(user.id, {
      stripeCustomerId: customer.id
    });

    return customer;
  }
}

export const creditsManagementEngine = new CreditsManagementEngine();