const isFileProtocol = () => window.location.protocol === "file:"

/** Opened from disk, every page has an opaque origin that cannot be named as a postMessage target. */
export function messageTargetOrigin(): string {
  return isFileProtocol() ? "*" : window.location.origin
}

/** On `file:` the origin is opaque, so the only available proof of the sender is the window itself. */
export function isTrustedMessage(event: MessageEvent, expectedSource: MessageEventSource | null): boolean {
  return isFileProtocol() ? event.source === expectedSource : event.origin === window.location.origin
}

/** Base for resolving request paths: `window.location.origin` is not a usable base on `file:`. */
export function requestBase(): string {
  return isFileProtocol() ? "http://deck.local" : window.location.origin
}
