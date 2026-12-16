import { TaskForm } from "@/components/TaskForm";
import { store } from "@/lib/store";
import { pageUser } from "@/lib/page-guard";

export const dynamic = "force-dynamic";

export default async function NewTask({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const me = await pageUser("/tasks/new");
  const { c } = await searchParams;
  const categories = await store.categories();
  return <TaskForm categories={categories} defaultSlug={c} me={{ id: me.id, display_name: me.display_name, initials: me.initials }} />;
}
