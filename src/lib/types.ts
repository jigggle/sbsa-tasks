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

export interface Category { id: string; slug: string; name: string; area: Area; sort: number }
export interface Step { id: string; task_id: string; title: string; done: boolean; position: number; created_at: string; done_at: string | null }
export interface TaskEvent { id: string; task_id: string; text: string; at: string }
export interface Task {
  id: string; title: string; notes: string; category_id: string | null;
  status: Status; priority: Priority; due_date: string | null; assignee: string;
  is_sample: boolean; created_by: string; created_at: string; updated_at: string;
}
export interface TaskWithSteps extends Task { steps: Step[] }
export interface TaskDetail extends TaskWithSteps { events: TaskEvent[] }

export interface TaskInput {
  title: string; notes?: string; category_id?: string | null; status?: Status; priority?: Priority;
  due_date?: string | null; assignee?: string; created_by?: string; steps?: string[];
}
export type TaskPatch = Partial<Omit<TaskInput, "steps">>;

export interface Store {
  mode: "database" | "demo";
  categories(): Promise<Category[]>;
  listTasks(): Promise<TaskWithSteps[]>;
  getTask(id: string): Promise<TaskDetail | null>;
  createTask(input: TaskInput): Promise<TaskDetail>;
  updateTask(id: string, patch: TaskPatch, actor?: string): Promise<TaskDetail | null>;
  removeTask(id: string): Promise<boolean>;
  addStep(taskId: string, title: string): Promise<Step | null>;
  updateStep(id: string, patch: { title?: string; done?: boolean }): Promise<Step | null>;
  removeStep(id: string): Promise<boolean>;
}
