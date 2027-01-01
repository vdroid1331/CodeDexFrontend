import { useQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";

import { shownWorkspaceQuery } from "../api/learn";
import type { AnyPage } from "../frame/document";
import FileTree from "../pages/Workspace/FileTree";
import { Failure, Loading } from "./States";
import Preview from "../pages/Pages/Preview";

/** What somebody has built here. Nothing of it is loaded or runs before the reader asks for it. */
function ShownWorkspace({ postId, title, isPage }: { postId: string; title: string; /** Others can only be read */ isPage: boolean }) {
  const [isOpen, setIsOpen] = useState(false);
  const { data, error, refetch } = useQuery({ ...shownWorkspaceQuery(postId), enabled: isOpen });
  const [wanted, setWanted] = useState("index.html");
  const [isRunning, setIsRunning] = useState(false);
  const files = data?.files;
  const page: AnyPage | null = useMemo(() => (files ? { workspace: files, setup: "" } : null), [files]);
  if (!isOpen) {
    return (
      <button className="btn btn-sm mb-6" onClick={() => setIsOpen(true)}>
        Look at the files
      </button>
    );
  }
  if (!data || !files || !page) return error ? <Failure error={error} onRetry={refetch} /> : <Loading rows={3} />;
  const active = wanted in files ? wanted : Object.keys(files)[0];
  return (
    <section className="mb-6" aria-label={`Files of ${title}`}>
      <div className="workspace-files shown-files">
        <FileTree files={files} active={active} onOpen={setWanted} />
        <pre className="min-h-0 min-w-0 flex-1 overflow-auto p-4 text-sm" tabIndex={0} aria-label={active}>
          {files[active]}
        </pre>
      </div>
      <p className="ws-muted my-3 text-sm">
        {data.authorName} has written this, not CodeDex.{isPage && " It runs in a frame that can reach neither your account nor the internet. Don't type passwords into it."}
      </p>
      {isPage && (isRunning ? (
        <div className="shown-page">
          <Preview page={page} />
        </div>
      ) : (
        <button className="btn btn-sm" onClick={() => setIsRunning(true)}>
          Run it
        </button>
      ))}
    </section>
  );
}

export default ShownWorkspace;
