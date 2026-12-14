const DEFAULT_URL = "/";
const NOTIFICATION_ICON = "/icons/icon-192.png";

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.delete("apis"));
});

function internalUrl(value) {
  if (typeof value !== "string" || !value.startsWith("/") || value.startsWith("//")) {
    return DEFAULT_URL;
  }

  try {
    const url = new URL(value, self.location.origin);
    return url.origin === self.location.origin
      ? `${url.pathname}${url.search}${url.hash}`
      : DEFAULT_URL;
  } catch {
    return DEFAULT_URL;
  }
}

function requestInAppSound(client, message) {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const finish = (played) => {
      clearTimeout(timeout);
      channel.port1.close();
      resolve(played);
    };
    const timeout = setTimeout(() => finish(false), 750);
    channel.port1.onmessage = (event) => finish(event.data === true);
    try {
      client.postMessage(message, [channel.port2]);
    } catch {
      finish(false);
    }
  });
}

async function notify(data) {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  const visible = windows.find((client) => client.focused && client.visibilityState === "visible")
    || windows.find((client) => client.visibilityState === "visible");
  const message = { type: "mn-mart-notification", eventId: data.eventId };
  const playedInApp = visible ? await requestInAppSound(visible, message) : false;
  for (const client of windows) {
    if (client.id !== visible?.id) client.postMessage(message);
  }

  await self.registration.showNotification(data.title, {
    body: data.body,
    icon: NOTIFICATION_ICON,
    data: { url: internalUrl(data.url) },
    tag: typeof data.eventId === "string" && data.eventId ? data.eventId : undefined,
    silent: playedInApp,
  });
}

self.addEventListener("push", (event) => {
  let payload;
  try {
    payload = event.data?.json();
  } catch {
    return;
  }

  const data = payload?.data;
  if (!data || typeof data.title !== "string" || typeof data.body !== "string") {
    return;
  }

  event.waitUntil(notify(data));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = internalUrl(event.notification.data?.url);
  const destination = new URL(path, self.location.origin).href;

  event.waitUntil(
    (async () => {
      const windowClients = await self.clients.matchAll({
        type: "window",
        includeUncontrolled: true,
      });
      const existingClient = windowClients.find((client) => {
        try {
          return new URL(client.url).origin === self.location.origin;
        } catch {
          return false;
        }
      });

      if (existingClient) {
        try {
          await existingClient.focus();

          if (existingClient.url !== destination) {
            const navigatedClient = await existingClient.navigate(destination);
            await navigatedClient?.focus();
          }

          return;
        } catch {
          // Fall back to opening the target when a stale client cannot be used.
        }
      }

      await self.clients.openWindow(destination);
    })()
  );
});
