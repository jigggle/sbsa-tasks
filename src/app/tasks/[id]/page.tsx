import { notFound } from "next/navigation";
import { TaskDetailView } from "@/components/TaskDetailView";
import { capabilities } from "@/lib/permissions";
import { store } from "@/lib/store";
import { pageUser } from "@/lib/page-guard";

export const dynamic = "force-dynamic";

export default async function TaskPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const me = await pageUser(`/tasks/${id}`);
  const [task, categories] = await Promise.all([store.getTask(id), store.categories()]);
  if (!task) notFound();
  return <TaskDetailView task={task} categories={categories} can={capabilities(me, task)} me={{ id: me.id, role: me.role }} />;
}
