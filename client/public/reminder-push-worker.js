self.addEventListener("push", (event) => {
  event.waitUntil(self.registration.showNotification("VoxTask reminder", {
    body: "A task reminder is due. Open VoxTask to review it.",
    tag: "voxtask-reminder",
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const taskPage = new URL("/tasks", self.location.origin);
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const workspace = windows.find((client) => client.url === taskPage.href);
    if (workspace) await workspace.focus();
    else await self.clients.openWindow(taskPage.href);
  })());
});
