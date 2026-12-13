/* ─────────────────────────────────────────────────────────────
   SSPoint · push notifications (round 29)
   The service worker + VAPID backend is gone.
   Notifications are now just stored in Firestore (schools/<id>/push)
   and shown in-app; subscribing is a no-op so old menu items keep working.
   ───────────────────────────────────────────────────────────── */
export const pushSupported = () => typeof window !== 'undefined' && 'Notification' in window
export const subscribePush = async () => {
  try {
    if (pushSupported() && Notification.permission === 'default') await Notification.requestPermission()
  } catch { /* ignore */ }
  return null
}
export const unsubscribePush = async () => null
export const listenPush = () => () => {}

/* compatibility shims — these used a realtime channel */
export const enablePush = async () => subscribePush()
export const localNotify = (title, body) => {
  try {
    if (pushSupported() && Notification.permission === 'granted') new Notification(title, { body })
  } catch { /* ignore */ }
  return null
}
export const registerServiceWorker = async () => null
export const subscribeRealtime = () => () => {}
