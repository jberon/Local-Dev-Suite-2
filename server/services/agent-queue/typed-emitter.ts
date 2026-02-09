import { EventEmitter } from "events";
import type { AgentJob, AgentEvent, ResourceInfo, QueueStats } from "@shared/agent-types";

export type AgentQueueEvents = {
  "job:update": [AgentJob];
  "stats:update": [QueueStats];
  "resource:update": [ResourceInfo];
  "event:new": [AgentEvent];
};

export class TypedAgentEmitter {
  private emitter = new EventEmitter();

  constructor() {
    this.emitter.setMaxListeners(50);
  }

  on<K extends keyof AgentQueueEvents>(event: K, listener: (...args: AgentQueueEvents[K]) => void): void {
    this.emitter.on(event, listener as (...args: unknown[]) => void);
  }

  off<K extends keyof AgentQueueEvents>(event: K, listener: (...args: AgentQueueEvents[K]) => void): void {
    this.emitter.off(event, listener as (...args: unknown[]) => void);
  }

  emit<K extends keyof AgentQueueEvents>(event: K, ...args: AgentQueueEvents[K]): void {
    this.emitter.emit(event, ...args);
  }
}
