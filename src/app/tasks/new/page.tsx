import { TaskForm } from "@/components/TaskForm";
import { store } from "@/lib/store";

export const dynamic = "force-dynamic";

export default async function NewTask({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const { c } = await searchParams;
  const categories = await store.categories();
  return <TaskForm categories={categories} defaultSlug={c} />;
}
