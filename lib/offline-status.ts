export function browserIsOffline() {
  return typeof navigator !== "undefined" && navigator.onLine === false
}

export function shouldUseCachedTrip(options: {
  liveReady: boolean
  browserOffline: boolean
  hasSnapshot: boolean
}) {
  if (options.liveReady || !options.hasSnapshot) return false
  return options.browserOffline
}
