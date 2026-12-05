import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import WorkspacePage from "../../pages/WorkspacePage.jsx";
import { authClient, authProject } from "./authClient.js";
import { displayNameFor } from "./profile.js";
import ProfileEditor from "./ProfileEditor.jsx";
import ReminderPushSettings from "./ReminderPushSettings.jsx";
import { disableReminderPush, pushConfigured } from "./reminderPush.js";
import {
  getAssistantAvailability, requestAnalyticsInsights, requestAssistantReply, requestCardSuggestion, requestDailyPlan,
  requestPrioritySuggestion, requestSubtaskSuggestions,
} from "./assistantApi.js";
import { createWorkspaceSync, readGuestWorkspace, requestWorkspace } from "./workspaceSync.js";

function SignInPanel({ panelRef }) {
  const [register, setRegister] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  async function submit(event) {
    event.preventDefault();
    const form = event.currentTarget;
    const fields = new FormData(form);
    const credentials = { email: fields.get("email").trim(), password: fields.get("password") };
    setBusy(true);
    setMessage("");
    try {
      const { data, error } = register
        ? await authClient.auth.signUp({
          ...credentials,
          options: { emailRedirectTo: `${window.location.origin}/` },
        })
        : await authClient.auth.signInWithPassword(credentials);
      if (error) throw error;
      if (register && !data.session) {
        form.reset();
        setMessage("Check your email for the confirmation link, then sign in.");
      }
    } catch (error) {
      if (error.code === "email_address_not_authorized") {
        setMessage("Registration is currently available to the VoxTask project team.");
      } else {
        setMessage(error.message || "Could not reach the sign-in service. Try again.");
      }
    } finally {
      setBusy(false);
    }
  }

  return (
    <details className="account-panel" ref={panelRef}>
      <summary>Sign in to sync</summary>
      <p>You’re using this browser’s local workspace. Signing in opens your account workspace.</p>
      <form className="account-form" onSubmit={submit}>
        <label>Email<input name="email" type="email" autoComplete="email" required /></label>
        <label>Password<input
          key={register ? "new-password" : "current-password"}
          name="password"
          type="password"
          autoComplete={register ? "new-password" : "current-password"}
          minLength={register ? 8 : undefined}
          required
        /></label>
        <div className="account-actions">
          <button className="secondary-button" disabled={busy}>{register ? "Create account" : "Sign in"}</button>
          <button className="secondary-button" type="button" disabled={busy} onClick={() => {
            setRegister(!register);
            setMessage("");
          }}>{register ? "Use an existing account" : "Create a VoxTask account"}</button>
        </div>
      </form>
      {message && <p role="status">{message}</p>}
    </details>
  );
}

const labels = {
  synced: "Synced",
  pending: "Changes waiting to sync",
  saving: "Syncing…",
  error: "Couldn’t sync. Your draft is saved in this tab.",
  conflict: "This workspace changed on another device. Your draft is saved in this tab.",
};

function exportDraft(snapshot) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "voxtask-workspace-draft.json";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function CloudBoard({ controller, user, reload, signOut, assistantFeatures }) {
  const status = useSyncExternalStore(controller.subscribe, controller.getStatus);
  const [message, setMessage] = useState("");
  const [view, setView] = useState(0);
  const [confirmDiscard, setConfirmDiscard] = useState(false);
  const [changingNotifications, setChangingNotifications] = useState(false);
  const canImport = controller.canImportGuest();
  const displayName = displayNameFor(user);

  useEffect(() => {
    if (status !== "synced") {
      const warn = (event) => {
        event.preventDefault();
        event.returnValue = true;
      };
      window.addEventListener("beforeunload", warn);
      return () => window.removeEventListener("beforeunload", warn);
    }
  }, [status]);

  function importTasks() {
    setMessage("");
    try {
      if (controller.importGuest(readGuestWorkspace(window.localStorage))) {
        setView((previous) => previous + 1);
        setMessage("Browser tasks and cards copied into your account workspace.");
      } else {
        setMessage("There are no saved browser tasks or cards to import.");
      }
    } catch {
      setMessage("The browser data could not be copied. Your original tasks and cards are still available locally.");
    }
  }

  const panel = (
    <section className="account-panel" aria-label="Cloud workspace">
      <div className="account-toolbar">
        <div>
          <strong>{displayName || user.email}</strong>
          {displayName && <p>{user.email}</p>}
          <p role="status">{labels[status]}</p>
        </div>
        <div className="account-actions">
          {canImport && <button className="secondary-button" onClick={importTasks}>Import browser tasks</button>}
          {status === "synced" && <button className="secondary-button" onClick={() => reload(false)}>Refresh from cloud</button>}
          {status === "error" && <button className="secondary-button" onClick={controller.flush}>Retry sync</button>}
          {(status === "conflict" || status === "error") && (
            <button className="secondary-button" onClick={() => exportDraft(controller.current())}>Download draft</button>
          )}
          {status === "conflict" && (
            <button className="secondary-button" onClick={() => setConfirmDiscard(true)}>Use cloud version</button>
          )}
          <button className="secondary-button" onClick={signOut} disabled={changingNotifications}>Sign out</button>
        </div>
      </div>
      <ProfileEditor user={user} />
      {pushConfigured && <ReminderPushSettings userId={user.id} setChangingNotifications={setChangingNotifications} />}
      {confirmDiscard && (
        <div className="account-actions">
          <span>Replace this tab’s draft with the saved cloud workspace?</span>
          <button className="secondary-button" onClick={() => reload(true)}>Replace draft</button>
          <button className="secondary-button" onClick={() => setConfirmDiscard(false)}>Cancel</button>
        </div>
      )}
      {message && <p role="status">{message}</p>}
    </section>
  );
  return <WorkspacePage
    key={view}
    storage={controller.storage}
    accountPanel={panel}
    taskAssistant={{
      suggest: assistantFeatures.subtasks ? (title, signal) => requestSubtaskSuggestions(user.id, title, signal) : undefined,
      prioritize: assistantFeatures.priority
        ? (title, daysUntilDue, signal) => requestPrioritySuggestion(user.id, title, daysUntilDue, signal)
        : undefined,
      categorize: assistantFeatures.cards
        ? (title, cards, signal) => requestCardSuggestion(user.id, title, cards, signal)
        : undefined,
    }}
    chatAssistant={assistantFeatures.chat
      ? { ask: (question, history, signal) => requestAssistantReply(user.id, question, history, signal) }
      : undefined}
    agendaAssistant={assistantFeatures.dayPlan
      ? { plan: (minutes, tasks, signal) => requestDailyPlan(user.id, minutes, tasks, signal) }
      : undefined}
    analyticsAssistant={assistantFeatures.analytics
      ? (summary, signal) => requestAnalyticsInsights(user.id, summary, signal)
      : undefined}
  />;
}

function CloudWorkspace({ user, signOut, assistantFeatures }) {
  const [load, setLoad] = useState({ id: 0, discard: false });
  const [result, setResult] = useState(null);
  const userId = user.id;
  const draftKey = `voxtask_draft:${authProject}:${userId}`;

  useEffect(() => {
    const abort = new AbortController();
    const request = (options) => requestWorkspace(authClient.auth, userId, options);
    let controller;

    async function openWorkspace() {
      try {
        const remote = await request({ signal: abort.signal });
        if (abort.signal.aborted) return;
        const draftStorage = window.sessionStorage;
        if (load.discard) draftStorage.removeItem(draftKey);
        controller = createWorkspaceSync({ remote, draftStorage, key: draftKey, request });
        setResult({ id: load.id, controller });
      } catch (error) {
        if (!abort.signal.aborted) setResult({ id: load.id, error: error.message });
      }
    }
    openWorkspace();
    return () => {
      abort.abort();
      controller?.dispose();
    };
  }, [draftKey, load, userId]);

  function reload(discard) {
    setLoad((current) => ({ id: current.id + 1, discard }));
  }

  if (result?.id === load.id && result.controller) {
    return <CloudBoard
      key={load.id}
      controller={result.controller}
      user={user}
      reload={reload}
      signOut={signOut}
      assistantFeatures={assistantFeatures}
    />;
  }

  const error = result?.id === load.id && result.error;
  return (
    <main className="account-loading">
      <h1>VoxTask</h1>
      <p role="status">{error || "Opening your cloud workspace…"}</p>
      <div className="account-actions">
        {error && <button className="secondary-button" onClick={() => reload(false)}>Try again</button>}
        <button className="secondary-button" onClick={signOut}>Sign out</button>
      </div>
    </main>
  );
}

export default function AccountWorkspace() {
  const [session, setSession] = useState(undefined);
  const [message, setMessage] = useState("");
  const [assistantFeatures, setAssistantFeatures] = useState({});
  const signInPanel = useRef(null);
  const accountId = session?.user.id;

  useEffect(() => {
    const { data } = authClient.auth.onAuthStateChange((_event, nextSession) => setSession(nextSession));
    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    const abort = new AbortController();
    getAssistantAvailability(abort.signal).then((available) => {
      if (!abort.signal.aborted) setAssistantFeatures(available);
    }).catch(() => {
      if (!abort.signal.aborted) setAssistantFeatures({});
    });
    return () => abort.abort();
  }, [accountId]);

  function openSignIn() {
    const panel = signInPanel.current;
    if (!panel) return;
    panel.open = true;
    panel.querySelector('input[name="email"]')?.focus();
  }

  async function signOut() {
    setMessage("");
    try {
      await disableReminderPush(session.user.id);
    } catch (error) {
      setMessage(error.message);
      return;
    }
    const { error } = await authClient.auth.signOut({ scope: "local" });
    if (error) setMessage("Couldn’t sign out. Try again when you’re back online.");
  }

  if (session === undefined) return <main className="account-loading"><p role="status">Opening VoxTask…</p></main>;
  if (!session) return <WorkspacePage
    accountPanel={<SignInPanel panelRef={signInPanel} />}
    taskAssistant={assistantFeatures.subtasks ? { signIn: openSignIn } : undefined}
    chatAssistant={assistantFeatures.chat ? { signIn: openSignIn } : undefined}
    agendaAssistant={assistantFeatures.dayPlan ? { signIn: openSignIn } : undefined}
  />;
  return (
    <>
      {message && <p className="account-alert" role="alert">{message}</p>}
      <CloudWorkspace
        key={session.user.id}
        user={session.user}
        signOut={signOut}
        assistantFeatures={assistantFeatures}
      />
    </>
  );
}
