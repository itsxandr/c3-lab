"use client";
import Link from "next/link";
import { useLiveQuery } from "dexie-react-hooks";
import { Twisty } from "@/components/cube/twisty";
import { Button } from "@/components/ui/modal";
import { LESSONS } from "@/data/lessons";
import { db } from "@/lib/database";

export function LessonView({ lessonId }: { lessonId: string }) {
  const lesson = LESSONS.find((l) => l.id === lessonId)!;
  const done = useLiveQuery(() => db().lessonProgress.get(lessonId), [lessonId]);
  const idx = LESSONS.findIndex((l) => l.id === lessonId);
  const next = LESSONS[idx + 1];
  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-6">
      <Link href="/learn" className="text-sm text-muted hover:text-ink">← Learn</Link>
      <header>
        <h1 className="text-3xl font-semibold tracking-tight">{lesson.title}</h1>
        <p className="text-muted">{lesson.summary}</p>
      </header>
      {lesson.steps.map((s, i) => (
        <section key={i} className="grid gap-5 rounded-2xl border border-line bg-card p-5 md:grid-cols-[1fr_320px]">
          <div>
            <h2 className="mb-2 font-semibold">{s.title}</h2>
            {s.body.map((p, k) => (
              <p key={k} className="mb-2 text-sm leading-relaxed text-silver">{p}</p>
            ))}
          </div>
          {s.demo && (
            <div>
              <div className="aspect-square rounded-xl border border-line">
                <Twisty setup={s.demo.setup} alg={s.demo.alg} stickering={s.demo.stickering} tempoScale={0.7} className="h-full w-full" />
              </div>
              <p className="mt-2 text-xs text-muted">{s.demo.caption} <span className="font-mono text-silver">{s.demo.alg}</span></p>
            </div>
          )}
        </section>
      ))}
      <div className="flex items-center gap-3">
        {done ? (
          <span className="text-sm text-lime">Completed {new Date(done.completedAt).toLocaleDateString()}</span>
        ) : (
          <Button variant="primary" onClick={() => db().lessonProgress.put({ lessonId, completedAt: Date.now() })}>Mark lesson complete</Button>
        )}
        {lesson.practice && <Link href={lesson.practice.href} className="text-sm text-lime hover:underline">{lesson.practice.label} →</Link>}
        {next && <Link href={`/learn/${next.id}`} className="ml-auto text-sm text-muted hover:text-ink">Next: {next.title} →</Link>}
      </div>
    </div>
  );
}
