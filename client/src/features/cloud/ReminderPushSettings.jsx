import { useEffect, useState } from "react";
import {
  disableReminderPush, enableReminderPush, pushSupported, reminderPushEnabled,
} from "./reminderPush.js";

export default function ReminderPushSettings({ userId, setChangingNotifications }) {
  const [enabled, setEnabled] = useState(null);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!pushSupported) return;
    let current = true;
    reminderPushEnabled(userId).then((value) => {
      if (current) setEnabled(value);
    }).catch(() => {
      if (current) setMessage("Couldn’t check browser notifications. Refresh to try again.");
    });
    return () => { current = false; };
  }, [userId]);

  async function toggle() {
    setChangingNotifications(true);
    setBusy(true);
    setMessage("");
    try {
      await (enabled ? disableReminderPush(userId) : enableReminderPush(userId));
      setEnabled(!enabled);
    } catch (error) {
      setMessage(error.message);
    } finally {
      setBusy(false);
      setChangingNotifications(false);
    }
  }

  if (!pushSupported) return <p>Browser reminder notifications aren’t available in this browser.</p>;
  return (
    <div className="account-actions">
      <button type="button" className="secondary-button" onClick={toggle} disabled={busy || enabled === null}>
        {enabled ? "Turn off browser notifications" : "Enable browser notifications"}
      </button>
      <p>Get reminder alerts on this browser when VoxTask is closed.</p>
      {message && <p role="status">{message}</p>}
    </div>
  );
}
