// The only place permission rules live.
import type { AccountPublic, SessionUser, TaskAccess } from "./types";

export type Action =
  | "task:view" | "task:create" | "task:edit" | "task:delete" | "task:collaborators"
  | "step:add" | "step:edit" | "step:delete" | "admin:accounts";

// Accepts a TaskAccess, or any task object (owner_id plus collaborators).
export type TaskLike = TaskAccess | { owner_id: string | null; collaborators: AccountPublic[] };

const collabIds = (t: TaskLike): string[] => ("collaborator_ids" in t ? t.collaborator_ids : t.collaborators.map((c) => c.id));

export function can(user: SessionUser | null | undefined, action: Action, task?: TaskLike | null): boolean {
  if (!user) return false;
  if (user.role === "admin") return true;
  if (action === "task:view" || action === "task:create") return true;
  if (action === "admin:accounts") return false;
  if (!task || !task.owner_id) return false; // tasks with no owner: admin only
  const isOwner = task.owner_id === user.id;
  const isCollab = collabIds(task).includes(user.id);
  switch (action) {
    case "task:edit":
    case "step:add":
    case "step:edit":
    case "step:delete":
      return isOwner || isCollab;
    case "task:delete":
    case "task:collaborators":
      return isOwner;
    default:
      return false;
  }
}

// Owner or admin manage collaborators; a collaborator may remove only themselves.
export function canRemoveCollaborator(user: SessionUser | null | undefined, task: TaskLike, accountId: string): boolean {
  if (can(user, "task:collaborators", task)) return true;
  return !!user && user.id === accountId && collabIds(task).includes(user.id);
}

export function capabilities(user: SessionUser | null | undefined, task: TaskLike | null | undefined) {
  return {
    edit: can(user, "task:edit", task),
    delete: can(user, "task:delete", task),
    manageCollaborators: can(user, "task:collaborators", task),
  };
}
