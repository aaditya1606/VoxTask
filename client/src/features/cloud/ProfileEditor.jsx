import { useEffect, useRef, useState } from "react";
import { authClient } from "./authClient.js";
import { displayNameFor, DISPLAY_NAME_LIMIT, saveDisplayName } from "./profile.js";

function DisplayNameForm({ user, onClose }) {
  const [name, setName] = useState(() => displayNameFor(user));
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const input = useRef(null);

  useEffect(() => input.current?.focus(), []);

  async function submit(event) {
    event.preventDefault();
    setError("");
    setSaving(true);
    try {
      await saveDisplayName(authClient.auth, user.id, name);
      onClose("Profile saved.");
    } catch (error) {
      setError(error.message);
      setSaving(false);
    }
  }

  return (
    <form className="account-form profile-form" onSubmit={submit}>
      <label>
        Display name
        <input
          ref={input}
          name="displayName"
          autoComplete="nickname"
          maxLength={DISPLAY_NAME_LIMIT}
          value={name}
          onChange={(event) => setName(event.target.value)}
          disabled={saving}
        />
      </label>
      <div className="account-actions">
        <button className="secondary-button" disabled={saving || name.trim() === displayNameFor(user)}>
          {saving ? "Saving…" : "Save profile"}
        </button>
        <button className="secondary-button" type="button" disabled={saving} onClick={() => onClose("")}>
          Cancel
        </button>
      </div>
      {error && <p role="alert">{error}</p>}
    </form>
  );
}

export default function ProfileEditor({ user }) {
  const [editing, setEditing] = useState(false);
  const [message, setMessage] = useState("");
  const editButton = useRef(null);
  const restoreFocus = useRef(false);

  useEffect(() => {
    if (!editing && restoreFocus.current) {
      editButton.current?.focus();
      restoreFocus.current = false;
    }
  }, [editing]);

  return editing ? (
    <DisplayNameForm user={user} onClose={(feedback) => {
      restoreFocus.current = true;
      setMessage(feedback);
      setEditing(false);
    }} />
  ) : (
    <div className="account-actions profile-form">
      <button ref={editButton} className="secondary-button" type="button" onClick={() => setEditing(true)}>
        Edit profile
      </button>
      {message && <p role="status">{message}</p>}
    </div>
  );
}
