import { authClient } from "./authClient.js";

const publicKey = import.meta.env.VITE_PUSH_PUBLIC_KEY?.trim();
const workerUrl = "/reminder-push-worker.js";

export const pushConfigured = Boolean(publicKey);
export const pushSupported = window.isSecureContext && "serviceWorker" in navigator
  && "PushManager" in window && "Notification" in window;

function subscriptions() {
  return authClient.from("reminder_push_subscriptions");
}

async function browserSubscription() {
  if (!pushSupported) return null;
  const worker = await navigator.serviceWorker.getRegistration(workerUrl);
  return (await worker?.pushManager.getSubscription()) ?? null;
}

async function isRegistered(subscription, userId) {
  if (!subscription) return false;
  const { data, error } = await subscriptions().select("id")
    .eq("user_id", userId).eq("endpoint", subscription.endpoint).maybeSingle();
  if (error) throw error;
  return Boolean(data);
}

async function activeAccount(userId) {
  const { data, error } = await authClient.auth.getSession();
  if (error || data.session?.user.id !== userId) throw new Error("Sign in again to change notifications.");
}

export async function reminderPushEnabled(userId) {
  return isRegistered(await browserSubscription(), userId);
}

export async function enableReminderPush(userId) {
  if (!pushConfigured || !pushSupported) throw new Error("Browser notifications are unavailable here.");
  const permission = await Notification.requestPermission();
  if (permission !== "granted") throw new Error("Allow notifications in your browser to enable reminders.");
  await activeAccount(userId);
  const registration = await navigator.serviceWorker.register(workerUrl);
  // ready waits for activation on the first visit.
  const worker = await navigator.serviceWorker.ready;
  if (worker.scope !== registration.scope) throw new Error("The reminder service worker could not start.");
  const previous = await worker.pushManager.getSubscription();
  if (await isRegistered(previous, userId)) return;
  // An unrecognized subscription may belong to a different account on this browser.
  if (previous) await previous.unsubscribe();
  const subscription = await worker.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey });
  try {
    await activeAccount(userId);
    const { error } = await subscriptions().upsert({ endpoint: subscription.endpoint }, {
      onConflict: "endpoint",
      ignoreDuplicates: true,
    });
    if (error || !(await isRegistered(subscription, userId))) throw new Error("Couldn’t save this browser’s notification subscription.");
  } catch (error) {
    await subscription.unsubscribe();
    throw error;
  }
}

export async function disableReminderPush(userId) {
  const subscription = await browserSubscription();
  if (!subscription) return;
  const [browser, cloud] = await Promise.allSettled([
    subscription.unsubscribe(),
    subscriptions().delete().eq("user_id", userId).eq("endpoint", subscription.endpoint),
  ]);
  if (browser.status === "rejected" && (cloud.status === "rejected" || cloud.value.error)) {
    throw new Error("Couldn’t turn off browser notifications. Try again.");
  }
}
