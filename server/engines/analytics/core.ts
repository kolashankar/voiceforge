import { storage } from "../../storage";
import type { PerformanceMetric, InsertPerformanceMetric, UsageEvent } from "@shared/schema";

export interface AnalyticsReport {
  period: 'daily' | 'weekly' | 'monthly';
  startDate: Date;
  endDate: Date;
  metrics: {
    totalUsers: number;
    activeUsers: number;
    totalProjects: number;
    completedProjects: number;
    totalCreditsSpent: number;
    averageProcessingTime: number;
    userSatisfactionScore: number;
    mostUsedVoices: Array<{ voiceId: string; count: number }>;
    popularLanguages: Array<{ language: string; count: number }>;
    peakUsageHours: Array<{ hour: number; count: number }>;
  };
}

export class AnalyticsEngine {
  async trackPerformanceMetric(
    projectId: string | null,
    metricType: string,
    metricValue: number,
    metadata?: any
  ): Promise<PerformanceMetric> {
    return await storage.createPerformanceMetric({
      projectId,
      metricType,
      metricValue: metricValue.toString(),
      metadata
    });
  }

  async generateUserAnalytics(userId: string, period: 'daily' | 'weekly' | 'monthly'): Promise<any> {
    const { startDate, endDate } = this.getPeriodDates(period);
    
    const usageEvents = await storage.getUsageEventsByUser(userId);
    const filteredEvents = usageEvents.filter(event => 
      new Date(event.createdAt) >= startDate && new Date(event.createdAt) <= endDate
    );

    return {
      totalEvents: filteredEvents.length,
      creditsSpent: filteredEvents.reduce((sum, event) => sum + (event.creditsUsed || 0), 0),
      projectsWorkedOn: new Set(filteredEvents.map(e => e.projectId).filter(Boolean)).size,
      mostUsedFeatures: this.calculateFeatureUsage(filteredEvents),
      dailyActivity: this.calculateDailyActivity(filteredEvents, startDate, endDate)
    };
  }

  private getPeriodDates(period: string): { startDate: Date; endDate: Date } {
    const endDate = new Date();
    const startDate = new Date();
    
    switch (period) {
      case 'daily':
        startDate.setDate(endDate.getDate() - 1);
        break;
      case 'weekly':
        startDate.setDate(endDate.getDate() - 7);
        break;
      case 'monthly':
        startDate.setMonth(endDate.getMonth() - 1);
        break;
    }
    
    return { startDate, endDate };
  }

  private calculateFeatureUsage(events: UsageEvent[]): Array<{ feature: string; count: number }> {
    const featureCounts = events.reduce((counts, event) => {
      counts[event.eventType] = (counts[event.eventType] || 0) + 1;
      return counts;
    }, {} as Record<string, number>);

    return Object.entries(featureCounts)
      .map(([feature, count]) => ({ feature, count }))
      .sort((a, b) => b.count - a.count);
  }

  private calculateDailyActivity(events: UsageEvent[], startDate: Date, endDate: Date): Array<{ date: string; count: number }> {
    const dailyActivity: Array<{ date: string; count: number }> = [];
    const currentDate = new Date(startDate);
    
    while (currentDate <= endDate) {
      const dateStr = currentDate.toISOString().split('T')[0];
      const dayEvents = events.filter(event => 
        event.createdAt.split('T')[0] === dateStr
      );
      
      dailyActivity.push({
        date: dateStr,
        count: dayEvents.length
      });
      
      currentDate.setDate(currentDate.getDate() + 1);
    }
    
    return dailyActivity;
  }
}

export const analyticsEngine = new AnalyticsEngine();