export type Provider = 'codex' | 'claude';
export type Stage = 'plan' | 'implement' | 'verify' | 'review';
export type Status = 'queued' | 'running' | 'completed' | 'blocked' | 'interrupted';
export type Command = [string, ...string[]];

export interface RunOptions {
  objective: string;
  cwd?: string;
  provider?: Provider;
  checks?: Command[];
  maxAttempts?: number;
  maxEngineers?: number;
  factoryDirectory?: string;
}

export interface CheckResult {
  command: Command;
  code: number;
  output: string;
}

export const ENGINEER_ROLES = {
  plan: 'Planning Engineer',
  research: 'Research Engineer',
  design: 'Design Engineer',
  implement: 'Implementation Engineer',
  testing: 'Testing Engineer',
  review: 'Review Engineer',
} as const;

export type EngineerRole = keyof typeof ENGINEER_ROLES;
/** 'specialist' is retained for historical session records. */
export type SessionRole = EngineerRole | 'specialist';
export type SessionStatus = 'running' | 'completed' | 'failed' | 'interrupted';

export interface EngineerAddress {
  engineer: number;
  role?: EngineerRole;
  workstream?: string;
}

export interface EngineerMessage {
  id: string;
  from: EngineerAddress & { role: EngineerRole };
  to: EngineerAddress;
  body: string;
  createdAt: string;
  deliveredAt?: string;
}

export interface SessionUsage {
  inputTokens?: number;
  outputTokens?: number;
  cacheReadTokens?: number;
  cacheCreationTokens?: number;
  totalTokens?: number;
}

/** One CLI launch made by a run's worker. */
export interface WorkerSession {
  role: SessionRole;
  roleName?: typeof ENGINEER_ROLES[EngineerRole];
  engineer?: number;
  workstream?: string;
  assignment?: string;
  provider: Provider;
  id?: string;
  /** Model reported by the CLI, or 'unknown'. */
  model: string;
  startedAt: string;
  endedAt?: string;
  status: SessionStatus;
  usage?: SessionUsage;
  costUsd?: number;
  error?: string;
}

export interface Workstream {
  id: string;
  assignment: string;
  ownedPaths: string[];
  dependsOn: string[];
  session?: string;
  workspace?: string;
  notes?: string;
  engineer?: number;
}

interface Plan {
  workstreams?: Workstream[];
  steps: string[];
  criteria: string[];
  skills?: string[];
  specialistSkills?: Record<string, string[]>;
  testingQuestion?: string;
}

export interface PlanningTask {
  role: 'plan' | 'research' | 'design';
  assignment: string;
  engineer: number;
  requester: number;
  findings?: string;
}

export interface StreamResult {
  stagingId: string;
  notes: string;
  changes: Array<{ path: string; before: string | null; after: string | null; transaction?: { name: string; identity: string } }>;
  integrated?: boolean;
}

export interface Run {
  id: string;
  objective: string;
  cwd: string;
  provider: Provider;
  status: Status;
  stage: Stage;
  attempts: number;
  maxAttempts: number;
  maxEngineers: number;
  roster?: number[];
  leadEngineer?: number;
  implementationEngineer?: number;
  messages?: EngineerMessage[];
  planning?: { draft: Plan; leadSession?: string; tasks: PlanningTask[] };
  planningFindings?: PlanningTask[];
  testing?: { attempt: number; question: string; engineer: number; findings?: string };
  round?: Record<string, StreamResult>;
  repairStreams?: string[];
  serialReason?: string;
  session?: string;
  /** Every CLI session launched for this run, oldest first. Absent on runs saved before 0.1.3. */
  sessions?: WorkerSession[];
  readOnly?: boolean;
  assignments?: string[];
  skillUsage?: Array<{ role: string; assignment?: string; workstream?: string; skills: string[] }>;
  specialistFindings?: Array<{ assignment: string; findings: string }>;
  workerPid?: number;
  executionId?: string;
  explanation?: string;
  plan?: Plan;
  review?: { passed: boolean; summary: string; evidence: Array<{ criterion: string; passed: boolean; evidence: string }> };
  implementation?: string;
  components?: Array<{ name: string; summary: string; files: string[] }>;
  changes?: string;
  discoverChecks?: boolean;
  checkSelection?: { attempt: number; engineer: number; candidateKey: string; command: Command | null };
  checks: Command[];
  results: CheckResult[];
  history?: Array<{ attempt: number; results: CheckResult[]; review: NonNullable<Run['review']> }>;
  baseline: string;
  updatedAt: string;
  events: Array<{ at: string; stage: Stage; message: string }>;
}
