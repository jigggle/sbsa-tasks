import { notFound } from "next/navigation";
import { TaskDetailView } from "@/components/TaskDetailView";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function TaskPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [task, categories] = await Promise.all([store.getTask(id), store.categories()]);
  if (!task) notFound();
  return <TaskDetailView task={task} categories={categories} />;
}
