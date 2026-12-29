import { useQuery } from "@tanstack/react-query";
import { type ReactNode, useEffect, useRef, useState } from "react";
import { Navigate, useLocation } from "react-router";

import { endSession, forgotPassword } from "../../api/auth";
import { sessionsQuery } from "../../api/queries";
import { useUser } from "../../api/session";
import Pagination from "../../components/Pagination";
import { Failure, Loading } from "../../components/States";
import useForm from "../../hooks/useForm";
import errorMessage from "../../utils/errorMessage";
import { loginPath } from "../../utils/nextPath";
import NotificationChoices from "./NotificationChoices";
import { FormError, SubmitButton } from "./parts";
import TwoFactor from "./TwoFactor";

/** With an id, links can lead to it. */
function Section({ title, id, children }: { title: string; id?: string; children: ReactNode }) {
  const { hash } = useLocation();
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    if (id && hash === `#${id}`) ref.current?.scrollIntoView();
  }, [id, hash]);
  return (
    <section ref={ref} id={id} className="flex flex-col gap-4 border-t border-base-300 pt-6">
      <h2 className="text-xl font-semibold">{title}</h2>
      {children}
    </section>
  );
}

/** Such as "Chrome on macOS". The order matters: Edge also calls itself Chrome, and Chrome calls itself Safari. */
function describeDevice(userAgent: string) {
  const find = (names: [string, string][]) => names.find(([text]) => userAgent.includes(text))?.[1];
  const browser = find([["Edg", "Edge"], ["OPR", "Opera"], ["Firefox", "Firefox"], ["Chrome", "Chrome"], ["Safari", "Safari"]]);
  const system = find([["iPhone", "iPhone"], ["iPad", "iPad"], ["Android", "Android"], ["Windows", "Windows"], ["Mac OS", "macOS"], ["Linux", "Linux"]]);
  return [browser ?? "Unknown browser", system].filter(Boolean).join(" on ");
}

function Sessions() {
  const user = useUser();
  const [page, setPage] = useState(1);
  const [error, setError] = useState("");
  const { data, error: loadError, isPlaceholderData, refetch } = useQuery(sessionsQuery(user?.id, page));

  if (!data) return loadError ? <Failure error={loadError} onRetry={refetch} /> : <Loading rows={2} />;
  const { sessions, pagination } = data;

  const end = async (id: string) => {
    setError("");
    try {
      await endSession(id);
    } catch (error) {
      setError(errorMessage(error));
    }
    if (sessions.length === 1 && page > 1) setPage(page - 1); // nothing is left on this one
    else await refetch();
  };

  return (
    <>
      <ul className="flex flex-col gap-3">
        {sessions.map(({ id, userAgent, lastUsedAt, current }) => (
          <li key={id} className="flex items-center justify-between gap-4">
            <div>
              <p>{describeDevice(userAgent)}</p>
              <p className="text-sm opacity-70">{current ? "This device" : `Last used ${new Date(lastUsedAt).toLocaleString()}`}</p>
            </div>
            {!current && (
              <button className="btn btn-sm" disabled={isPlaceholderData} onClick={() => end(id)}>
                Log out
              </button>
            )}
          </li>
        ))}
      </ul>
      <Pagination page={page} totalPages={pagination.totalPages} onChange={setPage} />
      <FormError>{error}</FormError>
    </>
  );
}

function Password({ email, hasPassword }: { email: string; hasPassword: boolean }) {
  const [isSent, setIsSent] = useState(false);
  const { submit, isSending, error } = useForm(async () => {
    await forgotPassword(email);
    setIsSent(true);
  });
  if (isSent) return <p role="status">We sent a link to {email}.</p>;
  return (
    <form className="flex flex-col gap-4" onSubmit={submit}>
      <p>{hasPassword ? "To change your password, we send you a link." : "You have no password yet. To add one, we send you a link."}</p>
      <FormError>{error}</FormError>
      <SubmitButton isSending={isSending}>Send me a link</SubmitButton>
    </form>
  );
}

function SettingsPage() {
  const user = useUser();
  if (user === undefined) return <p className="p-8">Loading…</p>;
  if (user === null) return <Navigate to={loginPath("/settings")} replace />;
  return (
    <main className="mx-auto flex w-full max-w-xl flex-col gap-8 px-4 py-12">
      <div>
        <h1 className="text-2xl font-semibold">{user.username}</h1>
        <p className="opacity-70">{user.email}</p>
      </div>
      <Section title="Two-factor login">
        <TwoFactor user={user} />
      </Section>
      <Section title="Password">
        <Password email={user.email} hasPassword={user.hasPassword} />
      </Section>
      <Section title="Notifications" id="notifications">
        <NotificationChoices />
      </Section>
      <Section title="Where you are logged in">
        <Sessions />
      </Section>
    </main>
  );
}

export default SettingsPage;
