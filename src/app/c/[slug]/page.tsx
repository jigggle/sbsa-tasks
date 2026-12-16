import { notFound } from "next/navigation";
import { TaskList } from "@/components/TaskList";
import { store } from "@/lib/store";
import { pageUser } from "@/lib/page-guard";

export const dynamic = "force-dynamic";

export default async function CategoryPage({ params, searchParams }: { params: Promise<{ slug: string }>; searchParams: Promise<{ view?: string }> }) {
  const { slug } = await params;
  const { view } = await searchParams;
  const me = await pageUser(`/c/${slug}`);
  const [categories, tasks] = await Promise.all([store.categories(), store.listTasks()]);
  if (!categories.some((c) => c.slug === slug)) notFound();
  return <TaskList categories={categories} tasks={tasks} active={slug} meId={me.id} owner={view === "mine" || view === "shared" ? view : "all"} />;
}
