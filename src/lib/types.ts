export type Status = "todo" | "doing" | "blocked" | "done";
export type Priority = "low" | "normal" | "high";
export type Area = "high_performance" | "pathway" | "governance";

export const STATUSES: { v: Status; label: string }[] = [
  { v: "todo", label: "To do" },
  { v: "doing", label: "In progress" },
  { v: "blocked", label: "Blocked" },
  { v: "done", label: "Done" },
];
export const PRIORITIES: { v: Priority; label: string }[] = [
  { v: "low", label: "Low" },
  { v: "normal", label: "Normal" },
  { v: "high", label: "High" },
];
export const AREA_LABEL: Record<Area, string> = {
  high_performance: "High performance",
  pathway: "Pathway",
  governance: "Meetings and governance",
};

export type Role = "admin" | "member";

export interface Account {
  id: string; username: string; email: string | null; display_name: string; role: Role; group_name: string;
  password_hash: string | null; disabled: boolean; must_change_password: boolean; session_version: number;
  created_at: string; updated_at: string;
}
// Account as listed for admins: never carries the hash.
export type AccountAdminView = Omit<Account, "password_hash"> & { has_password: boolean };
export interface AccountPublic { id: string; display_name: string; initials: string }
export interface SessionUser { id: string; username: string; display_name: string; role: Role; initials: string; must_change_password: boolean }

export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return "?";
  const a = parts[0][0] ?? "";
  const b = parts.length > 1 ? parts[parts.length - 1][0] ?? "" : "";
  return (a + b).toUpperCase();
}
export const toPublic = (a: { id: string; display_name: string }): AccountPublic => ({ id: a.id, display_name: a.display_name, initials: initialsOf(a.display_name) });
export const toSessionUser = (a: Account): SessionUser => ({
  id: a.id, username: a.username, display_name: a.display_name, role: a.role, initials: initialsOf(a.display_name), must_change_password: a.must_change_password,
});

export interface TaskAccess { owner_id: string | null; collaborator_ids: string[] }

export interface LoginLimiter {
  check(key: string): Promise<{ locked: boolean; retryAfterSec: number }>;
  fail(key: string): Promise<void>;
  reset(key: string): Promise<void>;
}

export interface NewAccount {
  username: string; email?: string | null; display_name: string; role?: Role; group_name?: string;
  password_hash?: string | null; must_change_password?: boolean;
}
export interface AccountPatch { display_name?: string; role?: Role; group_name?: string; disabled?: boolean; email?: string | null }

export interface AccountStore {
  findByLogin(login: string): Promise<Account | null>;
  getAccount(id: string): Promise<Account | null>;
  listAccounts(): Promise<AccountAdminView[]>;
  createAccount(input: NewAccount): Promise<Account>; // throws Error("Username already in use" | "Email already in use")
  updateAccount(id: string, patch: AccountPatch): Promise<Account | null>;
  setPassword(id: string, hash: string, mustChange: boolean): Promise<void>;
  bumpSessionVersion(id: string): Promise<number>;
  createPasswordToken(id: string, ttlHours: number): Promise<string>; // returns the raw token; only a sha256 is stored
  consumePasswordToken(raw: string): Promise<string | null>; // account id
  limiter: LoginLimiter;
}

export interface Category { id: string; slug: string; name: string; area: Area; sort: number }
export interface Step { id: string; task_id: string; title: string; done: boolean; position: number; created_at: string; done_at: string | null }
export interface TaskEvent { id: string; task_id: string; text: string; at: string; actor_id?: string | null }
export interface Task {
  id: string; title: string; notes: string; category_id: string | null;
  status: Status; priority: Priority; due_date: string | null; assignee: string;
  is_sample: boolean; created_by: string; created_at: string; updated_at: string;
  owner_id: string | null; owner: AccountPublic | null; collaborators: AccountPublic[];
}
export interface TaskWithSteps extends Task { steps: Step[] }
export interface TaskDetail extends TaskWithSteps { events: TaskEvent[] }

export interface TaskInput {
  title: string; notes?: string; category_id?: string | null; status?: Status; priority?: Priority;
  due_date?: string | null; assignee?: string; steps?: string[]; collaborator_ids?: string[];
}
export type TaskPatch = Partial<Omit<TaskInput, "steps" | "collaborator_ids">>;

export interface Store {
  mode: "database" | "demo";
  accounts: AccountStore;
  categories(): Promise<Category[]>;
  listTasks(): Promise<TaskWithSteps[]>;
  getTask(id: string): Promise<TaskDetail | null>;
  getStepTask(stepId: string): Promise<TaskDetail | null>;
  createTask(input: TaskInput, actor: SessionUser): Promise<TaskDetail>;
  updateTask(id: string, patch: TaskPatch, actor: SessionUser): Promise<TaskDetail | null>;
  removeTask(id: string): Promise<boolean>;
  setOwner(taskId: string, accountId: string, actor: SessionUser): Promise<TaskDetail | null>;
  setCollaborators(taskId: string, ids: string[], actor: SessionUser): Promise<TaskDetail | null>;
  addCollaborator(taskId: string, accountId: string, actor: SessionUser): Promise<TaskDetail | null>;
  removeCollaborator(taskId: string, accountId: string, actor: SessionUser): Promise<TaskDetail | null>;
  addStep(taskId: string, title: string, actor: SessionUser): Promise<Step | null>;
  updateStep(id: string, patch: { title?: string; done?: boolean }, actor: SessionUser): Promise<Step | null>;
  removeStep(id: string, actor?: SessionUser): Promise<boolean>;
  /** ids must be exactly the task's step ids; returns null if the task is missing or ids do not match. */
  reorderSteps(taskId: string, orderedStepIds: string[], actor: SessionUser): Promise<Step[] | null>;
}
