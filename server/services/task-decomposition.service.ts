import { getErrorMessage } from "../lib/errors";
import { BaseService, ManagedMap } from "../lib/base-service";
import { lazyService } from "../lib/lazy-service";

export interface DAGEdge {
  from: string;
  to: string;
  type: "hard" | "soft" | "conflict";
}

export interface DAGNode {
  id: string;
  subtask: Subtask;
  inEdges: DAGEdge[];
  outEdges: DAGEdge[];
  depth: number;
  parallelGroup: number;
}

export interface TaskDAG {
  nodes: Map<string, DAGNode>;
  edges: DAGEdge[];
  parallelGroups: DAGNode[][];
  maxParallelism: number;
  criticalPathLength: number;
}

export interface Subtask {
  id: string;
  parentId?: string;
  title: string;
  description: string;
  type: SubtaskType;
  priority: number;
  status: SubtaskStatus;
  dependencies: string[];
  estimatedComplexity: "trivial" | "simple" | "moderate" | "complex";
  assignedAgent?: AgentType;
  result?: SubtaskResult;
  createdAt: number;
  startedAt?: number;
  completedAt?: number;
  retryCount: number;
  maxRetries: number;
}

export type SubtaskType = 
  | "architecture"
  | "ui_component"
  | "api_endpoint"
  | "database"
  | "integration"
  | "testing"
  | "refactoring"
  | "documentation"
  | "deployment";

export type SubtaskStatus = 
  | "pending"
  | "blocked"
  | "in_progress"
  | "completed"
  | "failed"
  | "skipped";

export type AgentType =
  | "orchestrator"
  | "planner"
  | "coder"
  | "architect"
  | "ui_designer"
  | "tester"
  | "refactorer";

export interface SubtaskResult {
  success: boolean;
  output: string;
  artifacts: string[];
  errors: string[];
  metrics: {
    tokensUsed: number;
    timeMs: number;
  };
}

export interface DecomposedTask {
  id: string;
  projectId: string;
  originalPrompt: string;
  strategy: string;
  subtasks: Subtask[];
  dependencyGraph: Map<string, string[]>;
  executionOrder: string[];
  dag: TaskDAG;
  status: "pending" | "running" | "completed" | "failed" | "paused";
  progress: {
    total: number;
    completed: number;
    failed: number;
    inProgress: number;
  };
  createdAt: number;
  startedAt?: number;
  completedAt?: number;
}

interface DecompositionStrategy {
  name: string;
  patterns: RegExp[];
  subtaskTypes: SubtaskType[];
  estimatedSubtasks: number;
}

class TaskDecompositionService extends BaseService {
  private static instance: TaskDecompositionService;
  private activeTasks: ManagedMap<string, DecomposedTask>;
  private strategies: DecompositionStrategy[] = [];

  private constructor() {
    super("TaskDecompositionService");
    this.activeTasks = this.createManagedMap({ maxSize: 500, strategy: "lru" });
    this.initializeStrategies();
  }

  static getInstance(): TaskDecompositionService {
    if (!TaskDecompositionService.instance) {
      TaskDecompositionService.instance = new TaskDecompositionService();
    }
    return TaskDecompositionService.instance;
  }

  private initializeStrategies(): void {
    this.strategies = [
      {
        name: "full_stack_app",
        patterns: [/build.*app/i, /create.*application/i, /full.?stack/i],
        subtaskTypes: ["architecture", "database", "api_endpoint", "ui_component", "testing"],
        estimatedSubtasks: 8
      },
      {
        name: "api_service",
        patterns: [/api/i, /backend/i, /server/i, /endpoint/i],
        subtaskTypes: ["architecture", "database", "api_endpoint", "testing"],
        estimatedSubtasks: 5
      },
      {
        name: "ui_feature",
        patterns: [/component/i, /ui/i, /interface/i, /page/i, /form/i],
        subtaskTypes: ["ui_component", "integration", "testing"],
        estimatedSubtasks: 3
      },
      {
        name: "database_work",
        patterns: [/database/i, /schema/i, /migration/i, /model/i],
        subtaskTypes: ["database", "api_endpoint", "testing"],
        estimatedSubtasks: 4
      },
      {
        name: "integration",
        patterns: [/integrate/i, /connect/i, /third.?party/i, /external/i],
        subtaskTypes: ["architecture", "integration", "testing"],
        estimatedSubtasks: 4
      },
      {
        name: "refactor",
        patterns: [/refactor/i, /clean/i, /improve/i, /optimize/i],
        subtaskTypes: ["refactoring", "testing"],
        estimatedSubtasks: 3
      }
    ];
  }

  async decomposePrompt(
    projectId: string,
    prompt: string,
    context?: { files?: string[]; existingCode?: string }
  ): Promise<DecomposedTask> {
    const taskId = this.generateId();
    const strategy = this.detectStrategy(prompt);
    
    this.log("Decomposing prompt", { 
      taskId, 
      projectId, 
      strategy: strategy.name,
      promptLength: prompt.length 
    });

    const subtasks = await this.generateSubtasks(prompt, strategy, context);
    const dependencyGraph = this.buildDependencyGraph(subtasks);
    const executionOrder = this.topologicalSort(subtasks, dependencyGraph);
    const dag = this.buildTaskDAG(subtasks);

    const decomposedTask: DecomposedTask = {
      id: taskId,
      projectId,
      originalPrompt: prompt,
      strategy: strategy.name,
      subtasks,
      dependencyGraph,
      executionOrder,
      dag,
      status: "pending",
      progress: {
        total: subtasks.length,
        completed: 0,
        failed: 0,
        inProgress: 0
      },
      createdAt: Date.now()
    };

    this.activeTasks.set(taskId, decomposedTask);
    
    this.log("Task decomposed successfully", {
      taskId,
      subtaskCount: subtasks.length,
      executionOrder: executionOrder.slice(0, 5)
    });

    return decomposedTask;
  }

  private detectStrategy(prompt: string): DecompositionStrategy {
    for (const strategy of this.strategies) {
      for (const pattern of strategy.patterns) {
        if (pattern.test(prompt)) {
          return strategy;
        }
      }
    }
    return this.strategies[0];
  }

  private async generateSubtasks(
    prompt: string,
    strategy: DecompositionStrategy,
    context?: { files?: string[]; existingCode?: string }
  ): Promise<Subtask[]> {
    const subtasks: Subtask[] = [];
    const keywords = this.extractKeywords(prompt);
    
    if (strategy.subtaskTypes.includes("architecture")) {
      subtasks.push(this.createSubtask({
        title: "Analyze Requirements & Plan Architecture",
        description: `Analyze the request and create architectural plan: ${prompt.slice(0, 200)}...`,
        type: "architecture",
        priority: 1,
        assignedAgent: "planner",
        estimatedComplexity: "moderate"
      }));
    }

    if (strategy.subtaskTypes.includes("database")) {
      subtasks.push(this.createSubtask({
        title: "Design Data Model",
        description: "Create database schema and models based on requirements",
        type: "database",
        priority: 2,
        assignedAgent: "architect",
        dependencies: subtasks.filter(s => s.type === "architecture").map(s => s.id),
        estimatedComplexity: "moderate"
      }));
    }

    if (strategy.subtaskTypes.includes("api_endpoint")) {
      const apiDeps = subtasks.filter(s => s.type === "database" || s.type === "architecture").map(s => s.id);
      subtasks.push(this.createSubtask({
        title: "Implement API Endpoints",
        description: "Create API routes and controllers for data operations",
        type: "api_endpoint",
        priority: 3,
        assignedAgent: "coder",
        dependencies: apiDeps,
        estimatedComplexity: "moderate"
      }));
    }

    if (strategy.subtaskTypes.includes("ui_component")) {
      const componentKeywords = keywords.filter(k => 
        /form|table|list|card|modal|button|input|dashboard/i.test(k)
      );
      
      const uiDeps = subtasks.filter(s => s.type === "architecture" || s.type === "database").map(s => s.id);
      subtasks.push(this.createSubtask({
        title: "Build UI Components",
        description: `Create user interface components${componentKeywords.length > 0 ? `: ${componentKeywords.join(", ")}` : ""}`,
        type: "ui_component",
        priority: 3,
        assignedAgent: "ui_designer",
        dependencies: uiDeps,
        estimatedComplexity: "moderate"
      }));
    }

    if (strategy.subtaskTypes.includes("integration")) {
      subtasks.push(this.createSubtask({
        title: "Integrate Components",
        description: "Connect frontend to backend, wire up data flow",
        type: "integration",
        priority: 5,
        assignedAgent: "coder",
        dependencies: subtasks.filter(s => 
          s.type === "api_endpoint" || s.type === "ui_component"
        ).map(s => s.id),
        estimatedComplexity: "simple"
      }));
    }

    if (strategy.subtaskTypes.includes("testing")) {
      subtasks.push(this.createSubtask({
        title: "Validate & Test",
        description: "Run code validation, test functionality, fix errors",
        type: "testing",
        priority: 6,
        assignedAgent: "tester",
        dependencies: subtasks.filter(s => 
          s.type === "integration" || s.type === "ui_component" || s.type === "api_endpoint"
        ).map(s => s.id),
        estimatedComplexity: "simple"
      }));
    }

    if (strategy.subtaskTypes.includes("refactoring")) {
      subtasks.push(this.createSubtask({
        title: "Refactor & Optimize",
        description: "Clean up code, apply best practices, optimize performance",
        type: "refactoring",
        priority: 7,
        assignedAgent: "refactorer",
        dependencies: subtasks.filter(s => s.type === "testing").map(s => s.id),
        estimatedComplexity: "simple"
      }));
    }

    return subtasks;
  }

  private createSubtask(partial: Partial<Subtask>): Subtask {
    return {
      id: this.generateId(),
      title: partial.title || "Untitled Task",
      description: partial.description || "",
      type: partial.type || "integration",
      priority: partial.priority || 5,
      status: "pending",
      dependencies: partial.dependencies || [],
      estimatedComplexity: partial.estimatedComplexity || "simple",
      assignedAgent: partial.assignedAgent,
      createdAt: Date.now(),
      retryCount: 0,
      maxRetries: 3
    };
  }

  private extractKeywords(prompt: string): string[] {
    const stopWords = new Set(["a", "an", "the", "is", "are", "and", "or", "for", "to", "with", "that", "this", "it", "in", "on", "at"]);
    return prompt
      .toLowerCase()
      .split(/\s+/)
      .filter(word => word.length > 2 && !stopWords.has(word))
      .slice(0, 20);
  }

  private buildDependencyGraph(subtasks: Subtask[]): Map<string, string[]> {
    const graph = new Map<string, string[]>();
    for (const subtask of subtasks) {
      graph.set(subtask.id, subtask.dependencies);
    }
    return graph;
  }

  private topologicalSort(subtasks: Subtask[], graph: Map<string, string[]>): string[] {
    const visited = new Set<string>();
    const result: string[] = [];
    const inProgress = new Set<string>();

    const visit = (id: string) => {
      if (inProgress.has(id)) {
        this.logWarn("Circular dependency detected", { taskId: id });
        return;
      }
      if (visited.has(id)) return;

      inProgress.add(id);
      const deps = graph.get(id) || [];
      for (const dep of deps) {
        visit(dep);
      }
      inProgress.delete(id);
      visited.add(id);
      result.push(id);
    };

    const sorted = [...subtasks].sort((a, b) => a.priority - b.priority);
    for (const subtask of sorted) {
      visit(subtask.id);
    }

    return result;
  }

  async startTask(taskId: string): Promise<void> {
    const task = this.activeTasks.get(taskId);
    if (!task) {
      throw new Error(`Task ${taskId} not found`);
    }

    task.status = "running";
    task.startedAt = Date.now();
    this.log("Starting task execution", { taskId, subtaskCount: task.subtasks.length });
  }

  async executeNextSubtask(
    taskId: string,
    executor: (subtask: Subtask) => Promise<SubtaskResult>
  ): Promise<{ subtask: Subtask; result: SubtaskResult } | null> {
    const task = this.activeTasks.get(taskId);
    if (!task || task.status !== "running") {
      return null;
    }

    const nextSubtaskId = this.findNextExecutableSubtask(task);
    if (!nextSubtaskId) {
      if (task.progress.completed === task.progress.total) {
        task.status = "completed";
        task.completedAt = Date.now();
      }
      return null;
    }

    const subtask = task.subtasks.find(s => s.id === nextSubtaskId)!;
    subtask.status = "in_progress";
    subtask.startedAt = Date.now();
    task.progress.inProgress++;

    this.log("Executing subtask", { 
      taskId, 
      subtaskId: nextSubtaskId, 
      title: subtask.title 
    });

    try {
      const result = await executor(subtask);
      subtask.result = result;
      subtask.completedAt = Date.now();
      task.progress.inProgress--;

      if (result.success) {
        subtask.status = "completed";
        task.progress.completed++;
      } else {
        subtask.retryCount++;
        if (subtask.retryCount >= subtask.maxRetries) {
          subtask.status = "failed";
          task.progress.failed++;
        } else {
          subtask.status = "pending";
        }
      }

      return { subtask, result };
    } catch (error) {
      subtask.status = "failed";
      subtask.result = {
        success: false,
        output: "",
        artifacts: [],
        errors: [getErrorMessage(error)],
        metrics: { tokensUsed: 0, timeMs: Date.now() - (subtask.startedAt || Date.now()) }
      };
      task.progress.inProgress--;
      task.progress.failed++;
      
      return { subtask, result: subtask.result };
    }
  }

  private findNextExecutableSubtask(task: DecomposedTask): string | null {
    for (const subtaskId of task.executionOrder) {
      const subtask = task.subtasks.find(s => s.id === subtaskId);
      if (!subtask) continue;

      if (subtask.status !== "pending") continue;

      const depsCompleted = subtask.dependencies.every(depId => {
        const dep = task.subtasks.find(s => s.id === depId);
        return dep?.status === "completed";
      });

      if (depsCompleted) {
        return subtaskId;
      }
    }
    return null;
  }

  getTask(taskId: string): DecomposedTask | undefined {
    return this.activeTasks.get(taskId);
  }

  getTaskProgress(taskId: string): DecomposedTask["progress"] | null {
    const task = this.activeTasks.get(taskId);
    return task?.progress || null;
  }

  pauseTask(taskId: string): void {
    const task = this.activeTasks.get(taskId);
    if (task && task.status === "running") {
      task.status = "paused";
      this.log("Task paused", { taskId });
    }
  }

  resumeTask(taskId: string): void {
    const task = this.activeTasks.get(taskId);
    if (task && task.status === "paused") {
      task.status = "running";
      this.log("Task resumed", { taskId });
    }
  }

  cancelTask(taskId: string): void {
    const task = this.activeTasks.get(taskId);
    if (task) {
      task.status = "failed";
      for (const subtask of task.subtasks) {
        if (subtask.status === "pending" || subtask.status === "in_progress") {
          subtask.status = "skipped";
        }
      }
      this.log("Task cancelled", { taskId });
    }
  }

  rebuildDAGGroups(taskId: string): void {
    const task = this.activeTasks.get(taskId);
    if (!task) return;

    const nodes = task.dag.nodes;
    for (const node of nodes.values()) {
      node.inEdges = [];
      node.outEdges = [];
    }

    for (const edge of task.dag.edges) {
      const fromNode = nodes.get(edge.from);
      const toNode = nodes.get(edge.to);
      if (fromNode) fromNode.outEdges.push(edge);
      if (toNode) toNode.inEdges.push(edge);
    }

    this.calculateDAGDepths(nodes);
    const parallelGroups = this.computeParallelGroups(nodes);

    let groupIndex = 0;
    for (const group of parallelGroups) {
      for (const node of group) {
        node.parallelGroup = groupIndex;
      }
      groupIndex++;
    }

    task.dag.parallelGroups = parallelGroups;
    task.dag.maxParallelism = Math.max(1, ...parallelGroups.map(g => g.length));
    task.dag.criticalPathLength = parallelGroups.length;

    this.log("DAG groups rebuilt after conflict edges", {
      taskId,
      parallelGroupCount: parallelGroups.length,
      maxParallelism: task.dag.maxParallelism,
    });
  }

  buildTaskDAG(subtasks: Subtask[]): TaskDAG {
    const nodes = new Map<string, DAGNode>();
    const edges: DAGEdge[] = [];

    for (const subtask of subtasks) {
      nodes.set(subtask.id, {
        id: subtask.id,
        subtask,
        inEdges: [],
        outEdges: [],
        depth: 0,
        parallelGroup: -1,
      });
    }

    for (const subtask of subtasks) {
      const validDeps: string[] = [];
      for (const depId of subtask.dependencies) {
        if (!nodes.has(depId)) {
          this.logWarn("Skipping unknown dependency", { subtaskId: subtask.id, depId });
          continue;
        }
        validDeps.push(depId);
        const edge: DAGEdge = { from: depId, to: subtask.id, type: "hard" };
        edges.push(edge);
        const fromNode = nodes.get(depId);
        const toNode = nodes.get(subtask.id);
        if (fromNode) fromNode.outEdges.push(edge);
        if (toNode) toNode.inEdges.push(edge);
      }
      subtask.dependencies = validDeps;
    }

    this.calculateDAGDepths(nodes);
    const parallelGroups = this.computeParallelGroups(nodes);

    let groupIndex = 0;
    for (const group of parallelGroups) {
      for (const node of group) {
        node.parallelGroup = groupIndex;
      }
      groupIndex++;
    }

    const maxParallelism = Math.max(1, ...parallelGroups.map(g => g.length));
    const criticalPathLength = parallelGroups.length;

    this.log("Task DAG built", {
      nodeCount: nodes.size,
      edgeCount: edges.length,
      parallelGroupCount: parallelGroups.length,
      maxParallelism,
      criticalPathLength,
    });

    return { nodes, edges, parallelGroups, maxParallelism, criticalPathLength };
  }

  private calculateDAGDepths(nodes: Map<string, DAGNode>): void {
    const visited = new Set<string>();

    const calcDepth = (nodeId: string): number => {
      if (visited.has(nodeId)) {
        const node = nodes.get(nodeId);
        return node?.depth || 0;
      }
      visited.add(nodeId);
      const node = nodes.get(nodeId);
      if (!node) return 0;

      if (node.inEdges.length === 0) {
        node.depth = 0;
        return 0;
      }

      let maxParentDepth = 0;
      for (const edge of node.inEdges) {
        const parentDepth = calcDepth(edge.from);
        maxParentDepth = Math.max(maxParentDepth, parentDepth);
      }
      node.depth = maxParentDepth + 1;
      return node.depth;
    };

    for (const nodeId of nodes.keys()) {
      calcDepth(nodeId);
    }
  }

  private computeParallelGroups(nodes: Map<string, DAGNode>): DAGNode[][] {
    const maxDepth = Math.max(0, ...Array.from(nodes.values()).map(n => n.depth));
    const groups: DAGNode[][] = [];

    for (let d = 0; d <= maxDepth; d++) {
      const group = Array.from(nodes.values())
        .filter(n => n.depth === d)
        .sort((a, b) => a.subtask.priority - b.subtask.priority);
      if (group.length > 0) {
        groups.push(group);
      }
    }

    return groups;
  }

  findAllExecutableSubtasks(taskId: string): Subtask[] {
    const task = this.activeTasks.get(taskId);
    if (!task || task.status !== "running") return [];

    const ready: Subtask[] = [];
    for (const subtask of task.subtasks) {
      if (subtask.status !== "pending") continue;

      const depsCompleted = subtask.dependencies.every(depId => {
        const dep = task.subtasks.find(s => s.id === depId);
        return dep?.status === "completed";
      });

      if (!depsCompleted) continue;

      const dagNode = task.dag.nodes.get(subtask.id);
      if (dagNode) {
        const conflictEdgesBlocking = dagNode.inEdges.some(edge => {
          if (edge.type !== "conflict") return false;
          const depSubtask = task.subtasks.find(s => s.id === edge.from);
          return depSubtask && depSubtask.status !== "completed" && depSubtask.status !== "failed" && depSubtask.status !== "skipped";
        });
        if (conflictEdgesBlocking) continue;
      }

      ready.push(subtask);
    }

    return ready;
  }

  getDAG(taskId: string): TaskDAG | undefined {
    const task = this.activeTasks.get(taskId);
    return task?.dag;
  }

  getDAGVisualization(taskId: string): {
    taskId: string;
    nodes: Array<{ id: string; title: string; type: SubtaskType; status: SubtaskStatus; depth: number; parallelGroup: number; complexity: string; runningMs?: number; error?: string }>;
    edges: Array<{ from: string; to: string; type: string }>;
    groups: Array<{ index: number; nodeIds: string[] }>;
    metrics: { maxParallelism: number; criticalPathLength: number; estimatedSpeedup: number };
    wallClockMs: number;
    totalCpuMs: number;
    status: "pending" | "running" | "completed" | "failed";
  } | null {
    const task = this.activeTasks.get(taskId);
    if (!task) return null;

    const dag = task.dag;
    const nodesArr = Array.from(dag.nodes.values()).map(n => {
      const runningMs = n.subtask.startedAt && !n.subtask.completedAt
        ? Date.now() - n.subtask.startedAt
        : n.subtask.startedAt && n.subtask.completedAt
        ? n.subtask.completedAt - n.subtask.startedAt
        : undefined;

      return {
        id: n.id,
        title: n.subtask.title,
        type: n.subtask.type,
        status: n.subtask.status,
        depth: n.depth,
        parallelGroup: n.parallelGroup,
        complexity: n.subtask.estimatedComplexity,
        runningMs,
        error: n.subtask.result?.errors?.[0],
      };
    });

    const edgesArr = dag.edges.map(e => ({
      from: e.from,
      to: e.to,
      type: e.type,
    }));

    const groups = dag.parallelGroups.map((g, i) => ({
      index: i,
      nodeIds: g.map(n => n.id),
    }));

    const totalTasks = task.subtasks.length;
    const criticalPath = dag.criticalPathLength;
    const estimatedSpeedup = criticalPath > 0 ? totalTasks / criticalPath : 1;

    const wallClockMs = task.startedAt ? Date.now() - task.startedAt : 0;
    const totalCpuMs = task.subtasks.reduce((sum, s) => {
      if (s.startedAt && s.completedAt) return sum + (s.completedAt - s.startedAt);
      return sum;
    }, 0);

    return {
      taskId,
      nodes: nodesArr,
      edges: edgesArr,
      groups,
      metrics: {
        maxParallelism: dag.maxParallelism,
        criticalPathLength: criticalPath,
        estimatedSpeedup: Math.round(estimatedSpeedup * 10) / 10,
      },
      wallClockMs,
      totalCpuMs,
      status: task.status as "pending" | "running" | "completed" | "failed",
    };
  }

  markSubtaskInProgress(taskId: string, subtaskId: string): void {
    const task = this.activeTasks.get(taskId);
    if (!task) return;
    const subtask = task.subtasks.find(s => s.id === subtaskId);
    if (subtask && subtask.status === "pending") {
      subtask.status = "in_progress";
      subtask.startedAt = Date.now();
      task.progress.inProgress++;
    }
  }

  markSubtaskCompleted(taskId: string, subtaskId: string, result: SubtaskResult): void {
    const task = this.activeTasks.get(taskId);
    if (!task) return;
    const subtask = task.subtasks.find(s => s.id === subtaskId);
    if (subtask && subtask.status === "in_progress") {
      subtask.status = "completed";
      subtask.result = result;
      subtask.completedAt = Date.now();
      task.progress.inProgress--;
      task.progress.completed++;

      if (task.progress.completed + task.progress.failed === task.progress.total) {
        task.status = task.progress.failed > 0 ? "failed" : "completed";
        task.completedAt = Date.now();
      }
    }
  }

  markSubtaskFailed(taskId: string, subtaskId: string, error: string): void {
    const task = this.activeTasks.get(taskId);
    if (!task) return;
    const subtask = task.subtasks.find(s => s.id === subtaskId);
    if (subtask && subtask.status === "in_progress") {
      subtask.retryCount++;
      if (subtask.retryCount >= subtask.maxRetries) {
        subtask.status = "failed";
        subtask.result = {
          success: false,
          output: "",
          artifacts: [],
          errors: [error],
          metrics: { tokensUsed: 0, timeMs: Date.now() - (subtask.startedAt || Date.now()) },
        };
        subtask.completedAt = Date.now();
        task.progress.inProgress--;
        task.progress.failed++;

        const terminalCount = task.subtasks.filter(
          s => s.status === "completed" || s.status === "failed"
        ).length;
        if (terminalCount === task.subtasks.length) {
          task.status = task.progress.failed > 0 ? "failed" : "completed";
          task.completedAt = Date.now();
        }
      } else {
        subtask.status = "pending";
        task.progress.inProgress--;
      }
    }
  }

  private generateId(): string {
    return `task_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  }

  destroy(): void {
    this.activeTasks.clear();
    this.strategies = [];
    this.log("TaskDecompositionService shutting down");
  }
}

export const taskDecompositionService = lazyService(() => TaskDecompositionService.getInstance());
