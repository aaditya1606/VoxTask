import { BOARD_STORAGE_KEY, loadBoardCards } from "../board/boardModel.js";
import { TASK_STORAGE_KEY, loadTasks } from "../tasks/taskStorage.js";

const fields = new Map([[TASK_STORAGE_KEY, "tasks"], [BOARD_STORAGE_KEY, "cards"]]);

function isSnapshot(value) {
  return value && Number.isSafeInteger(value.revision) && value.revision >= 0 &&
    Array.isArray(value.tasks) && Array.isArray(value.cards);
}

function stableJson(data) {
  return JSON.stringify(data, (_, value) => (
    value && typeof value === "object" && !Array.isArray(value)
      ? Object.fromEntries(Object.keys(value).sort().map((key) => [key, value[key]]))
      : value
  ));
}

function sameContent(left, right) {
  return stableJson([left.tasks, left.cards]) === stableJson([right.tasks, right.cards]);
}

export function readGuestWorkspace(storage) {
  const savedTasks = storage.getItem(TASK_STORAGE_KEY);
  const { tasks, warning } = loadTasks(() => storage);
  if (warning) throw new Error("Some browser tasks could not be read. The import was canceled.");
  return { tasks: savedTasks === null ? [] : tasks, cards: loadBoardCards(storage) };
}

export function readWorkspaceDraft(storage, key) {
  const raw = storage.getItem(key);
  if (raw === null) return null;
  const draft = JSON.parse(raw);
  if (!isSnapshot(draft)) throw new Error("The saved sync draft could not be read.");
  return draft;
}

export async function requestWorkspace(auth, userId, { snapshot, signal } = {}) {
  const { data, error } = await auth.getSession();
  if (error || data.session?.user.id !== userId) throw new Error("Your session expired. Sign in again.");
  const response = await fetch("/api/workspace", {
    method: snapshot ? "PUT" : "GET",
    headers: {
      Authorization: `Bearer ${data.session.access_token}`,
      ...(snapshot ? { "Content-Type": "application/json" } : {}),
    },
    body: snapshot ? JSON.stringify(snapshot) : undefined,
    signal: signal ? AbortSignal.any([signal, AbortSignal.timeout(25_000)]) : AbortSignal.timeout(25_000),
    cache: "no-store",
  });
  const dataOut = await response.json().catch(() => null);
  if (!response.ok || !isSnapshot(dataOut)) {
    throw Object.assign(new Error(dataOut?.error || "Could not reach the VoxTask API."), { status: response.status });
  }
  return dataOut;
}

export function createWorkspaceSync({ remote, draftStorage, key, request, delay = 400 }) {
  let draft = readWorkspaceDraft(draftStorage, key);
  if (draft && sameContent(draft, remote)) {
    draftStorage.removeItem(key);
    draft = null;
  }
  let current = draft ?? remote;
  let status = !draft ? "synced" : draft.revision === remote.revision ? "pending" : "conflict";
  let timer;
  let abort;
  let disposed = false;
  const listeners = new Set();

  function notify(next) {
    status = next;
    for (const listener of listeners) listener();
  }

  function queue() {
    clearTimeout(timer);
    timer = setTimeout(flush, delay);
  }

  function stage(content) {
    const next = { ...current, ...content };
    draftStorage.setItem(key, JSON.stringify(next));
    current = next;
    if (status === "saving" || status === "conflict") return;
    notify("pending");
    queue();
  }

  async function flush() {
    clearTimeout(timer);
    if (disposed || !["pending", "error"].includes(status)) return;
    const submitted = current;
    abort = new AbortController();
    const { signal } = abort;
    notify("saving");
    try {
      let saved;
      try {
        saved = await request({ snapshot: submitted, signal });
      } catch (error) {
        if (error.status !== 409) throw error;
        saved = await request({ signal });
        if (!sameContent(submitted, saved)) {
          if (!disposed) notify("conflict");
          return;
        }
      }
      if (disposed) return;
      if (current === submitted) {
        draftStorage.removeItem(key);
        current = saved;
        notify("synced");
      } else {
        current = { ...current, revision: saved.revision };
        draftStorage.setItem(key, JSON.stringify(current));
        notify("pending");
        queue();
      }
    } catch {
      if (!disposed) notify("error");
    } finally {
      abort = null;
    }
  }

  if (status === "pending") queue();

  function canImportGuest() {
    return status === "synced" && current.tasks.length === 0 && current.cards.length === 0;
  }

  return {
    storage: {
      getItem: (field) => JSON.stringify(current[fields.get(field)]),
      setItem: (field, value) => stage({ [fields.get(field)]: JSON.parse(value) }),
    },
    current: () => current,
    getStatus: () => status,
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    canImportGuest,
    importGuest(content) {
      if (!canImportGuest()) return false;
      if (!content.tasks.length && !content.cards.length) return false;
      stage(content);
      return true;
    },
    flush,
    dispose() {
      disposed = true;
      clearTimeout(timer);
      abort?.abort();
    },
  };
}
