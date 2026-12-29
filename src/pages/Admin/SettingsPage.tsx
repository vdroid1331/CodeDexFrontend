import { useQuery, useQueryClient } from "@tanstack/react-query";
import type { SiteSettings } from "codedex-shared/contracts";
import { type FormEvent, useState } from "react";

import { saveSettings } from "../../api/admin";
import { settingsQuery } from "../../api/queries";
import { Failure, Loading } from "../../components/States";
import useAction from "../../hooks/useAction";
import useTitle from "../../hooks/useTitle";
import { ConfirmDialog, ErrorText } from "./parts";

type Editable = Omit<SiteSettings, "languages">;
const SWITCHES: { name: "registration" | "submissions" | "runs" | "ai" | "maintenance"; label: string; hint: string }[] = [
  { name: "registration", label: "New accounts", hint: "Whether people can sign up" },
  { name: "submissions", label: "Submissions", hint: "Whether code can be submitted" },
  { name: "runs", label: "Runs", hint: "Whether code can be tried out without submitting it" },
  { name: "ai", label: "AI feedback", hint: "Explanations, hints and code reviews by a language model. Judging works without it" },
  { name: "maintenance", label: "Maintenance", hint: "Turns all of these off, except for admins, and says so on every page" },
];

function Form({ settings }: { settings: Editable }) {
  const queryClient = useQueryClient();
  const [values, setValues] = useState(settings);
  const [isAsking, setIsAsking] = useState(false);
  const [isSaved, setIsSaved] = useState(false);
  const { run, isBusy, error } = useAction();

  const change = (changes: Partial<Editable>) => {
    setIsSaved(false);
    setValues({ ...values, ...changes });
  };
  const save = async () => {
    queryClient.setQueryData(settingsQuery.queryKey, await saveSettings(values));
    setIsSaved(true);
  };
  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    if (values.maintenance && !settings.maintenance) setIsAsking(true);
    else run(save);
  };

  return (
    <form className="card-box admin-form max-w-2xl" onSubmit={onSubmit}>
      <label className="flex flex-col gap-1">
        <span className="font-medium">Announcement</span>
        <span className="ws-muted text-sm">Shown on top of every page. Leave it empty for none</span>
        <textarea className="textarea textarea-bordered !font-sans" rows={2} maxLength={300} value={values.announcement} onChange={(e) => change({ announcement: e.target.value })} />
      </label>
      {SWITCHES.map(({ name, label, hint }) => (
        <label key={name} className="flex cursor-pointer items-center justify-between gap-4">
          <span>
            <span className="block font-medium">{label}</span>
            <span className="ws-muted text-sm">{hint}</span>
          </span>
          <input type="checkbox" aria-label={label} className={`toggle ${name === "maintenance" ? "toggle-warning" : "toggle-success"}`} checked={values[name]} onChange={(e) => change({ [name]: e.target.checked })} />
        </label>
      ))}
      <ErrorText>{error}</ErrorText>
      <div className="flex items-center gap-3">
        <button className="btn btn-primary btn-sm" disabled={isBusy}>
          Save
        </button>
        {isSaved && <span role="status">Saved. It takes a few seconds to work everywhere.</span>}
      </div>
      {isAsking && (
        <ConfirmDialog title="Start the maintenance" confirm="Start" isDangerous onConfirm={save} onClose={() => setIsAsking(false)}>
          <p>Only admins will be able to run and submit code, and nobody can sign up. Everyone else can still read.</p>
        </ConfirmDialog>
      )}
    </form>
  );
}

function SettingsPage() {
  useTitle("Site settings");
  const { data, error, refetch } = useQuery(settingsQuery);
  const form = () => {
    const { announcement, maintenance, registration, submissions, runs, ai } = data!;
    return <Form settings={{ announcement, maintenance, registration, submissions, runs, ai }} />;
  };
  return (
    <>
      <h1 className="mb-5">Site settings</h1>
      {data ? form() : error ? <Failure error={error} onRetry={refetch} /> : <Loading />}
    </>
  );
}

export default SettingsPage;
