// Keep the allowed push providers in sync with the subscription table constraint.
const pushEndpoint = /^https:\/\/(?:fcm\.googleapis\.com\/fcm\/send\/|updates\.push\.services\.mozilla\.com\/wpush\/v2\/|web\.push\.apple\.com\/|[a-z0-9-]+\.notify\.windows\.com\/w\/)[A-Za-z0-9_./~%?=&+:-]+$/;

export async function dispatchReminder(delivery, { send, remove, finish }) {
  if (!pushEndpoint.test(delivery.endpoint)) {
    await finish(delivery);
    return "failed";
  }

  let status;
  try {
    status = await send(delivery.endpoint);
  } catch {
    return "retry";
  }
  if (status === 404 || status === 410) {
    await remove(delivery.subscription_id);
    return "expired";
  }
  if (status === 408 || status === 429 || status >= 500) return "retry";
  await finish(delivery);
  return status >= 200 && status < 300 ? "sent" : "failed";
}
