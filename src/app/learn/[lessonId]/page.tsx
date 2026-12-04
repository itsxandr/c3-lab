import { notFound } from "next/navigation";
import { LESSONS } from "@/data/lessons";
import { LessonView } from "@/components/learn/lesson-view";

export function generateStaticParams() {
  return LESSONS.map((l) => ({ lessonId: l.id }));
}

export default async function LessonPage({ params }: { params: Promise<{ lessonId: string }> }) {
  const { lessonId } = await params;
  const lesson = LESSONS.find((l) => l.id === lessonId);
  if (!lesson) notFound();
  return <LessonView lessonId={lesson.id} />;
}
