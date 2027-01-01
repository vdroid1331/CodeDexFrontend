import { isFilePath, type WorkspaceFiles } from "codedex-shared/contracts";
import { type FormEvent, useState } from "react";

import Dialog from "../../components/Dialog";
import Icon from "../../components/Icon";

type Folder = { files: { name: string; path: string }[]; folders: Map<string, Folder> };

function toTree(paths: string[]) {
  const root: Folder = { files: [], folders: new Map() };
  for (const path of [...paths].sort()) {
    const parts = path.split("/");
    const name = parts.pop()!;
    let folder = root;
    for (const part of parts) {
      if (!folder.folders.has(part)) folder.folders.set(part, { files: [], folders: new Map() });
      folder = folder.folders.get(part)!;
    }
    folder.files.push({ name, path });
  }
  return root;
}

type TreeProps = { files: WorkspaceFiles; active: string; onOpen: (path: string) => void; /** Without it, nothing can be changed */ onChange?: (files: WorkspaceFiles, active: string) => void };
type Asking = "new" | "rename" | "delete";

/** All files in their folders. A folder is there as long as a file is in it. */
function FileTree({ files, active, onOpen, onChange }: TreeProps) {
  const [asking, setAsking] = useState<Asking | null>(null);
  const close = () => setAsking(null);
  return (
    <nav className="file-tree" aria-label="Files">
      {onChange && (
        <div className="flex items-center justify-end gap-1 px-1">
          <button className="ws-icon-button" title="New file" aria-label="New file" onClick={() => setAsking("new")}>
            <span className="text-lg leading-none">+</span>
          </button>
          <button className="ws-icon-button" title="Rename this file" aria-label="Rename this file" disabled={!(active in files)} onClick={() => setAsking("rename")}>
            <Icon name="edit" />
          </button>
          <button className="ws-icon-button" title="Delete this file" aria-label="Delete this file" disabled={!(active in files)} onClick={() => setAsking("delete")}>
            <Icon name="remove" />
          </button>
        </div>
      )}
      <Branch folder={toTree(Object.keys(files))} active={active} onOpen={onOpen} />
      {onChange && (asking === "new" || asking === "rename") && (
        <NameDialog
          files={files}
          old={asking === "rename" ? active : undefined}
          folder={active.includes("/") ? active.slice(0, active.lastIndexOf("/") + 1) : ""}
          onClose={close}
          onName={(path) => {
            const { [asking === "rename" ? active : ""]: text = "", ...others } = files;
            onChange({ ...others, [path]: text }, path);
            close();
          }}
        />
      )}
      {onChange && asking === "delete" && (
        <Dialog title={`Delete ${active}?`} onClose={close}>
          <p>This can't be undone.</p>
          <div className="flex justify-end gap-2">
            <button className="btn btn-sm" onClick={close}>
              Keep it
            </button>
            <button
              className="btn btn-error btn-sm"
              disabled={Object.keys(files).length === 1}
              onClick={() => {
                const others = Object.fromEntries(Object.entries(files).filter(([path]) => path !== active));
                onChange(others, "index.html" in others ? "index.html" : Object.keys(others)[0]);
                close();
              }}
            >
              Delete
            </button>
          </div>
        </Dialog>
      )}
    </nav>
  );
}

function Branch({ folder, active, onOpen }: { folder: Folder; active: string; onOpen: (path: string) => void }) {
  return (
    <ul>
      {[...folder.folders].map(([name, inside]) => (
        <li key={name}>
          <details open>
            <summary>{name}</summary>
            <Branch folder={inside} active={active} onOpen={onOpen} />
          </details>
        </li>
      ))}
      {folder.files.map(({ name, path }) => (
        <li key={path}>
          <button aria-current={path === active} title={path} onClick={() => onOpen(path)}>
            {name}
          </button>
        </li>
      ))}
    </ul>
  );
}

type NameDialogProps = { files: WorkspaceFiles; old?: string; folder: string; onName: (path: string) => void; onClose: () => void };

function NameDialog({ files, old, folder, onName, onClose }: NameDialogProps) {
  const [path, setPath] = useState(old ?? folder);
  const [error, setError] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (path === old) return onClose();
    const others = Object.keys(files).filter((other) => other !== old);
    if (!isFilePath(path)) return setError("Use letters, digits, dots, - and _, and / for folders.");
    if (others.includes(path)) return setError("There is a file with this name already.");
    if (others.some((other) => other.startsWith(`${path}/`) || path.startsWith(`${other}/`))) return setError("A file and a folder can't have the same name.");
    onName(path);
  };
  return (
    <Dialog title={old ? `Rename ${old}` : "New file"} onClose={onClose}>
      <form className="flex flex-col gap-3" onSubmit={submit}>
        <label className="flex flex-col gap-1">
          Name, with its folders
          <input className="input input-bordered w-full" autoFocus autoCapitalize="off" spellCheck={false} placeholder="src/list.js" value={path} aria-invalid={error !== ""} aria-describedby="file-name-error" onChange={(e) => setPath(e.target.value.trim())} />
        </label>
        <p id="file-name-error" role="alert" className="ws-bad text-sm">
          {error}
        </p>
        {old && <p className="ws-muted text-sm">Files that import it have to be changed by you.</p>}
        <button className="btn btn-primary btn-sm self-end">{old ? "Rename" : "Create"}</button>
      </form>
    </Dialog>
  );
}

export default FileTree;
