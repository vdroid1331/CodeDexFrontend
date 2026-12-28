import type { InputHTMLAttributes, ReactNode } from "react";

export function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <main className="mx-auto w-full max-w-md px-4 py-12">
      <h1 className="mb-6 text-2xl font-semibold">{title}</h1>
      <div className="flex flex-col gap-4">{children}</div>
    </main>
  );
}

export function Field({ label, hint, ...input }: { label: string; hint?: string } & InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-sm">{label}</span>
      <input className="input input-bordered w-full" required {...input} />
      {hint && <span className="text-xs opacity-70">{hint}</span>}
    </label>
  );
}

export function CodeField({ label = "Code from your authenticator app, or a recovery code" }: { label?: string }) {
  return <Field label={label} name="code" autoComplete="one-time-code" autoCapitalize="off" spellCheck={false} minLength={6} maxLength={30} />;
}

export function SubmitButton({ isSending, children }: { isSending: boolean; children: ReactNode }) {
  return (
    <button className="btn btn-primary" disabled={isSending}>
      {isSending && <span className="loading loading-spinner loading-sm" />}
      {children}
    </button>
  );
}

/** Read aloud when it appears. */
export function FormError({ children }: { children: string }) {
  return (
    <p role="alert" className="text-sm text-error empty:hidden">
      {children}
    </p>
  );
}
