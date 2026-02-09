import { RingBuffer } from "./ring-buffer";
import { TypedAgentEmitter } from "./typed-emitter";
import type { AgentQueueEvents } from "./typed-emitter";
import { QUEUE_CONFIG } from "./queue-config";
import type { AgentEvent } from "@shared/agent-types";

export class AgentEventBus {
  private emitter = new TypedAgentEmitter();
  private events = new RingBuffer<AgentEvent>(QUEUE_CONFIG.ringBufferCapacity);

  addEvent(projectId: string, projectName: string, type: AgentEvent["type"], message: string, metadata?: Record<string, unknown>): void {
    const event: AgentEvent = {
      id: `evt_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      timestamp: Date.now(),
      projectId,
      projectName,
      type,
      message,
      metadata,
    };
    this.events.push(event);
    this.emitter.emit("event:new", event);
  }

  getEvents(sinceTimestamp?: number, projectId?: string, limit: number = 100): AgentEvent[] {
    let filtered = this.events.toArray();
    if (sinceTimestamp) {
      filtered = filtered.filter(e => e.timestamp > sinceTimestamp);
    }
    if (projectId) {
      filtered = filtered.filter(e => e.projectId === projectId);
    }
    return filtered.slice(-limit);
  }

  on<K extends keyof AgentQueueEvents>(event: K, listener: (...args: AgentQueueEvents[K]) => void): void {
    this.emitter.on(event, listener);
  }

  off<K extends keyof AgentQueueEvents>(event: K, listener: (...args: AgentQueueEvents[K]) => void): void {
    this.emitter.off(event, listener);
  }

  emit<K extends keyof AgentQueueEvents>(event: K, ...args: AgentQueueEvents[K]): void {
    this.emitter.emit(event, ...args);
  }
}
