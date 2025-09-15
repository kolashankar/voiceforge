import { storage } from "../../storage";
import { WebSocketServer, WebSocket } from "ws";
import type { CollaborationSession, InsertCollaborationSession } from "@shared/schema";

export interface CollaborationEvent {
  type: 'cursor_move' | 'segment_edit' | 'voice_change' | 'timeline_update' | 'comment_add';
  userId: string;
  projectId: string;
  timestamp: number;
  data: any;
}

export interface CursorPosition {
  userId: string;
  segmentId?: string;
  position: { x: number; y: number };
  timestamp: number;
}

export interface ProjectComment {
  id: string;
  userId: string;
  projectId: string;
  segmentId?: string;
  text: string;
  timestamp: number;
  resolved: boolean;
}

export interface RealtimeUpdate {
  type: string;
  projectId: string;
  data: any;
  timestamp: number;
  source: string;
}

export class CollaborationEngine {
  private activeSessions: Map<string, Set<WebSocket>> = new Map();
  private userCursors: Map<string, CursorPosition> = new Map();
  private projectComments: Map<string, ProjectComment[]> = new Map();
  
  constructor(private wss: WebSocketServer) {
    this.setupWebSocketHandlers();
  }

  private setupWebSocketHandlers(): void {
    this.wss.on('connection', (ws: WebSocket, req: any) => {
      const projectId = req.url?.split('projectId=')[1]?.split('&')[0];
      const userId = req.url?.split('userId=')[1]?.split('&')[0];
      
      if (!projectId || !userId) {
        ws.close(4000, 'Missing projectId or userId');
        return;
      }

      this.handleUserConnection(ws, projectId, userId);
    });
  }

  private async handleUserConnection(ws: WebSocket, projectId: string, userId: string): Promise<void> {
    // Add user to project session
    if (!this.activeSessions.has(projectId)) {
      this.activeSessions.set(projectId, new Set());
    }
    this.activeSessions.get(projectId)!.add(ws);

    // Create collaboration session record
    const session = await storage.createCollaborationSession({
      projectId,
      userId,
      sessionType: 'editing',
      isActive: true,
      lastActivity: new Date()
    });

    // Send current project state to new user
    this.sendProjectState(ws, projectId);

    // Notify other users about new collaborator
    this.broadcastToProject(projectId, {
      type: 'user_joined',
      userId,
      projectId,
      timestamp: Date.now(),
      data: { sessionId: session.id }
    }, ws);

    // Handle incoming messages
    ws.on('message', (message: string) => {
      try {
        const event: CollaborationEvent = JSON.parse(message);
        this.handleCollaborationEvent(event, ws, projectId, userId);
      } catch (error) {
        console.error('Invalid collaboration event:', error);
      }
    });

    // Handle disconnection
    ws.on('close', () => {
      this.handleUserDisconnection(projectId, userId, ws);
    });

    // Update last activity periodically
    const activityInterval = setInterval(async () => {
      if (ws.readyState === WebSocket.OPEN) {
        await storage.updateCollaborationSession(session.id, {
          lastActivity: new Date()
        });
      } else {
        clearInterval(activityInterval);
      }
    }, 30000); // Update every 30 seconds
  }

  private async handleCollaborationEvent(
    event: CollaborationEvent,
    ws: WebSocket,
    projectId: string,
    userId: string
  ): Promise<void> {
    switch (event.type) {
      case 'cursor_move':
        this.handleCursorMove(event, projectId, userId);
        break;
      
      case 'segment_edit':
        await this.handleSegmentEdit(event, projectId, userId);
        break;
      
      case 'voice_change':
        await this.handleVoiceChange(event, projectId, userId);
        break;
      
      case 'timeline_update':
        await this.handleTimelineUpdate(event, projectId, userId);
        break;
      
      case 'comment_add':
        await this.handleCommentAdd(event, projectId, userId);
        break;
    }

    // Broadcast event to other collaborators
    this.broadcastToProject(projectId, event, ws);
  }

  private handleCursorMove(event: CollaborationEvent, projectId: string, userId: string): void {
    const cursorPosition: CursorPosition = {
      userId,
      segmentId: event.data.segmentId,
      position: event.data.position,
      timestamp: event.timestamp
    };

    this.userCursors.set(`${projectId}:${userId}`, cursorPosition);

    // Remove old cursor positions (older than 5 seconds)
    const cutoffTime = Date.now() - 5000;
    for (const [key, cursor] of this.userCursors.entries()) {
      if (cursor.timestamp < cutoffTime) {
        this.userCursors.delete(key);
      }
    }
  }

  private async handleSegmentEdit(event: CollaborationEvent, projectId: string, userId: string): Promise<void> {
    const { segmentId, updates } = event.data;
    
    try {
      // Update the segment
      await storage.updateCaptionSegment(segmentId, updates);
      
      // Create usage event for collaboration
      await storage.createUsageEvent({
        userId,
        projectId,
        eventType: 'segment_edit',
        resourceType: 'caption_segment',
        resourceId: segmentId,
        details: {
          collaborativeEdit: true,
          updates: Object.keys(updates)
        }
      });
    } catch (error) {
      console.error('Failed to handle segment edit:', error);
    }
  }

  private async handleVoiceChange(event: CollaborationEvent, projectId: string, userId: string): Promise<void> {
    const { segmentId, voiceId } = event.data;
    
    try {
      await storage.updateCaptionSegment(segmentId, {
        voiceId,
        isProcessed: false // Mark as needing reprocessing
      });
    } catch (error) {
      console.error('Failed to handle voice change:', error);
    }
  }

  private async handleTimelineUpdate(event: CollaborationEvent, projectId: string, userId: string): Promise<void> {
    const { timelineData } = event.data;
    
    try {
      const timeline = await storage.getVideoTimelineByProject(projectId);
      if (timeline) {
        await storage.updateVideoTimeline(timeline.id, {
          timelineData,
          updatedAt: new Date()
        });
      }
    } catch (error) {
      console.error('Failed to handle timeline update:', error);
    }
  }

  private async handleCommentAdd(event: CollaborationEvent, projectId: string, userId: string): Promise<void> {
    const { text, segmentId } = event.data;
    
    const comment: ProjectComment = {
      id: `comment-${Date.now()}-${userId}`,
      userId,
      projectId,
      segmentId,
      text,
      timestamp: event.timestamp,
      resolved: false
    };

    // Store comment
    if (!this.projectComments.has(projectId)) {
      this.projectComments.set(projectId, []);
    }
    this.projectComments.get(projectId)!.push(comment);

    // In a production system, comments would be stored in the database
    // await storage.createProjectComment(comment);
  }

  private broadcastToProject(projectId: string, event: CollaborationEvent, excludeWs?: WebSocket): void {
    const projectSessions = this.activeSessions.get(projectId);
    if (!projectSessions) return;

    const message = JSON.stringify(event);
    
    projectSessions.forEach(ws => {
      if (ws !== excludeWs && ws.readyState === WebSocket.OPEN) {
        ws.send(message);
      }
    });
  }

  private async sendProjectState(ws: WebSocket, projectId: string): Promise<void> {
    try {
      // Get current project data
      const project = await storage.getProject(projectId);
      const segments = await storage.getCaptionSegmentsByProject(projectId);
      const timeline = await storage.getVideoTimelineByProject(projectId);
      
      // Get current collaborators
      const activeCursors = Array.from(this.userCursors.entries())
        .filter(([key]) => key.startsWith(`${projectId}:`))
        .map(([, cursor]) => cursor);

      // Get project comments
      const comments = this.projectComments.get(projectId) || [];

      const projectState = {
        type: 'project_state',
        projectId,
        timestamp: Date.now(),
        data: {
          project,
          segments,
          timeline,
          activeCursors,
          comments
        }
      };

      ws.send(JSON.stringify(projectState));
    } catch (error) {
      console.error('Failed to send project state:', error);
    }
  }

  private async handleUserDisconnection(projectId: string, userId: string, ws: WebSocket): Promise<void> {
    // Remove from active sessions
    const projectSessions = this.activeSessions.get(projectId);
    if (projectSessions) {
      projectSessions.delete(ws);
      
      if (projectSessions.size === 0) {
        this.activeSessions.delete(projectId);
      }
    }

    // Remove cursor
    this.userCursors.delete(`${projectId}:${userId}`);

    // Update session status
    try {
      const sessions = await storage.getCollaborationSessionsByProject(projectId);
      const userSession = sessions.find(s => s.userId === userId && s.isActive);
      
      if (userSession) {
        await storage.updateCollaborationSession(userSession.id, {
          isActive: false,
          lastActivity: new Date()
        });
      }
    } catch (error) {
      console.error('Failed to update session on disconnect:', error);
    }

    // Notify other users
    this.broadcastToProject(projectId, {
      type: 'user_left',
      userId,
      projectId,
      timestamp: Date.now(),
      data: {}
    });
  }

  async getProjectCollaborators(projectId: string): Promise<{
    activeSessions: CollaborationSession[];
    activeUsers: number;
    recentActivity: CollaborationSession[];
  }> {
    const allSessions = await storage.getCollaborationSessionsByProject(projectId);
    const activeSessions = allSessions.filter(s => s.isActive);
    
    // Get recent activity (last 24 hours)
    const yesterday = new Date(Date.now() - 24 * 60 * 60 * 1000);
    const recentActivity = allSessions.filter(s => 
      new Date(s.lastActivity) > yesterday
    );

    return {
      activeSessions,
      activeUsers: activeSessions.length,
      recentActivity
    };
  }

  async resolveComment(projectId: string, commentId: string): Promise<void> {
    const comments = this.projectComments.get(projectId);
    if (comments) {
      const comment = comments.find(c => c.id === commentId);
      if (comment) {
        comment.resolved = true;
        
        // Notify collaborators
        this.broadcastToProject(projectId, {
          type: 'comment_resolved',
          userId: '',
          projectId,
          timestamp: Date.now(),
          data: { commentId }
        });
      }
    }
  }

  async getProjectComments(projectId: string): Promise<ProjectComment[]> {
    return this.projectComments.get(projectId) || [];
  }
}

export let collaborationEngine: CollaborationEngine;