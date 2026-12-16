import { TaskList } from "@/components/TaskList";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [categories, tasks] = await Promise.all([store.categories(), store.listTasks()]);
  return <TaskList categories={categories} tasks={tasks} />;
}
