import { notFound } from "next/navigation";
import { TaskList } from "@/components/TaskList";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function CategoryPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const [categories, tasks] = await Promise.all([store.categories(), store.listTasks()]);
  if (!categories.some((c) => c.slug === slug)) notFound();
  return <TaskList categories={categories} tasks={tasks} active={slug} />;
}
