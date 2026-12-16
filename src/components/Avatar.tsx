import type { AccountPublic } from "@/lib/types";

// Small round initials badge. Colour comes from the account id so the same person always looks the same.
const HUES = [352, 214, 28, 160, 262, 190, 330, 100];
function hue(id: string) {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) >>> 0;
  return HUES[h % HUES.length];
}

export function Avatar({ person, size = "md", label = true }: { person: { id: string; initials: string; display_name: string }; size?: "sm" | "md" | "lg"; label?: boolean }) {
  return (
    <span className={`avatar ${size}`} style={{ "--h": hue(person.id) } as React.CSSProperties} title={person.display_name} {...(label ? { role: "img", "aria-label": person.display_name } : { "aria-hidden": true })}>
      {person.initials}
    </span>
  );
}

// Owner first, then collaborators, with +N overflow.
export function AvatarStack({ owner, collaborators, max = 3 }: { owner: AccountPublic | null; collaborators: AccountPublic[]; max?: number }) {
  const all = [...(owner ? [owner] : []), ...collaborators];
  if (!all.length) return null;
  const shown = all.slice(0, max);
  const extra = all.length - shown.length;
  return (
    <span className="avatars" role="group" aria-label={`People on this task: ${all.map((p) => p.display_name).join(", ")}`}>
      {shown.map((p) => <Avatar key={p.id} person={p} size="sm" label={false} />)}
      {extra > 0 && <span className="avatar sm more" aria-hidden>+{extra}</span>}
    </span>
  );
}
