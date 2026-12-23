import type { ReactNode } from "react";

/** The look of the chats. Nothing in here knows a rule. */
export function ChatShell({ step, title, badge, children }: { step: string; title: string; badge?: ReactNode; children: ReactNode }) {
  return (
    <div className="mx-auto w-full max-w-md px-4 pb-16">
      <div className="flex items-center gap-3 pt-6">
        {badge}
        <p className="text-xs tracking-[0.18em] text-mute uppercase">{step}</p>
      </div>
      <h1 className="mt-1 text-4xl text-sand">{title}</h1>
      <div className="mt-5">{children}</div>
    </div>
  );
}
