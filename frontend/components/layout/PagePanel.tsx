import type { ReactNode } from "react";

/**
 * The white panel every signed-in page sits in, with its heading (design 6.8). One place for the
 * page padding and title sizes, so My Tasks, Profile, and the rest match the Dashboard.
 */
export default function PagePanel({
  title,
  subtitle,
  actions,
  children,
}: {
  title: string;
  subtitle?: string;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="p-3 shell:p-4">
      <div className="rounded-2xl bg-panel p-4 sm:rounded-[20px] sm:p-6 animate-fade-in">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0">
            <h1 className="text-[22px] font-bold tracking-tight sm:text-[28px]">{title}</h1>
            {subtitle && <p className="mt-1 text-[13px] text-ink-500">{subtitle}</p>}
          </div>
          {actions}
        </div>
        <div className="mt-6">{children}</div>
      </div>
    </div>
  );
}
