import { TaskList } from "@/components/TaskList";
import { store } from "@/lib/store";
import { pageUser } from "@/lib/page-guard";

export const dynamic = "force-dynamic";

export default async function Home({ searchParams }: { searchParams: Promise<{ view?: string }> }) {
  const me = await pageUser("/");
  const { view } = await searchParams;
  const [categories, tasks] = await Promise.all([store.categories(), store.listTasks()]);
  return <TaskList categories={categories} tasks={tasks} meId={me.id} owner={view === "mine" || view === "shared" ? view : "all"} />;
}
