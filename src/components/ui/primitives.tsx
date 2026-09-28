import type { ComponentPropsWithoutRef, ReactNode } from "react";

/** Tiny className joiner (avoids adding a clsx dependency). */
export function cx(...parts: Array<string | false | null | undefined>): string {
  return parts.filter(Boolean).join(" ");
}

export function Card({
  title,
  subtitle,
  icon,
  action,
  children,
  className,
}: {
  title?: ReactNode;
  subtitle?: ReactNode;
  icon?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section
      className={cx(
        "rounded-3xl bg-white p-5 shadow-[0_1px_2px_rgba(66,52,40,0.05),0_16px_40px_-24px_rgba(66,52,40,0.35)] ring-1 ring-stone-200/70 sm:p-6",
        className,
      )}
    >
      {(title || action) && (
        <header className="mb-4 flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            {icon && (
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-terracotta-soft text-terracotta">
                {icon}
              </span>
            )}
            <div className="min-w-0">
              {title && (
                <h2 className="truncate text-base font-semibold tracking-tight text-stone-800">
                  {title}
                </h2>
              )}
              {subtitle && (
                <p className="truncate text-xs text-stone-500">{subtitle}</p>
              )}
            </div>
          </div>
          {action && <div className="shrink-0">{action}</div>}
        </header>
      )}
      {children}
    </section>
  );
}

type ButtonVariant = "primary" | "secondary" | "ghost" | "danger";
type ButtonSize = "sm" | "md";

const BUTTON_VARIANTS: Record<ButtonVariant, string> = {
  primary:
    "bg-terracotta text-white shadow-sm hover:bg-terracotta-dark hover:shadow",
  secondary:
    "bg-white text-stone-700 ring-1 ring-stone-200 hover:bg-stone-50 hover:ring-stone-300",
  ghost: "text-stone-500 hover:bg-stone-100 hover:text-stone-700",
  danger: "text-red-500 hover:bg-red-50",
};

const BUTTON_SIZES: Record<ButtonSize, string> = {
  sm: "h-8 gap-1 px-3 text-xs",
  md: "h-10 gap-1.5 px-5 text-sm",
};

export function Button({
  variant = "secondary",
  size = "md",
  className,
  ...props
}: ComponentPropsWithoutRef<"button"> & {
  variant?: ButtonVariant;
  size?: ButtonSize;
}) {
  return (
    <button
      className={cx(
        "inline-flex items-center justify-center rounded-full font-medium transition-all active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-50 disabled:active:scale-100",
        BUTTON_SIZES[size],
        BUTTON_VARIANTS[variant],
        className,
      )}
      {...props}
    />
  );
}

export function Field({
  label,
  htmlFor,
  children,
  hint,
}: {
  label: string;
  htmlFor?: string;
  children: ReactNode;
  hint?: string;
}) {
  return (
    <label htmlFor={htmlFor} className="flex flex-col gap-1.5 text-sm">
      <span className="font-medium text-stone-600">{label}</span>
      {children}
      {hint && <span className="text-xs text-stone-400">{hint}</span>}
    </label>
  );
}

const CONTROL_STYLES =
  "h-10 w-full rounded-xl bg-stone-50 px-3.5 text-sm text-stone-800 outline-none ring-1 ring-stone-200 transition placeholder:text-stone-400 focus:bg-white focus:ring-2 focus:ring-terracotta/50";

export function Input(props: ComponentPropsWithoutRef<"input">) {
  return <input {...props} className={cx(CONTROL_STYLES, props.className)} />;
}

export function Select(props: ComponentPropsWithoutRef<"select">) {
  return (
    <select {...props} className={cx(CONTROL_STYLES, "px-3", props.className)} />
  );
}

type BadgeTone = "accent" | "neutral" | "success";

const BADGE_TONES: Record<BadgeTone, string> = {
  accent: "bg-terracotta-soft text-terracotta",
  neutral: "bg-stone-100 text-stone-500",
  success: "bg-emerald-100 text-emerald-700",
};

export function Badge({
  children,
  tone = "accent",
  className,
}: {
  children: ReactNode;
  tone?: BadgeTone;
  className?: string;
}) {
  return (
    <span
      className={cx(
        "inline-flex min-w-[1.375rem] items-center justify-center rounded-full px-2 py-0.5 text-xs font-semibold",
        BADGE_TONES[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function EmptyState({
  icon,
  title,
  children,
}: {
  icon?: ReactNode;
  title?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center gap-2 rounded-2xl bg-cream-soft/70 px-6 py-10 text-center">
      {icon && (
        <div className="mb-1 flex h-12 w-12 items-center justify-center rounded-2xl bg-white text-terracotta shadow-sm">
          {icon}
        </div>
      )}
      {title && (
        <p className="text-sm font-semibold text-stone-700">{title}</p>
      )}
      <p className="max-w-xs text-sm text-stone-500">{children}</p>
    </div>
  );
}

export function SectionHeading({
  step,
  title,
  subtitle,
}: {
  step?: number | string;
  title: ReactNode;
  subtitle?: ReactNode;
}) {
  return (
    <div className="flex items-center gap-3">
      {step !== undefined && (
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-terracotta text-sm font-semibold text-white shadow-sm">
          {step}
        </span>
      )}
      <div>
        <h2 className="text-lg font-semibold tracking-tight text-stone-800">
          {title}
        </h2>
        {subtitle && <p className="text-sm text-stone-500">{subtitle}</p>}
      </div>
    </div>
  );
}
