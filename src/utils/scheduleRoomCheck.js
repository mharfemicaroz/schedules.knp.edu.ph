export function roomCheckPayload(payload, enabled) {
  if (Array.isArray(payload)) return payload.map(item => roomCheckPayload(item, enabled));
  const next = { ...payload, checkRoomConflicts: enabled === true };
  if (payload?.candidate) next.candidate = roomCheckPayload(payload.candidate, enabled);
  if (Array.isArray(payload?.items)) next.items = roomCheckPayload(payload.items, enabled);
  return next;
}

// Scope the preference to this view; never change the shared API singleton.
export function scheduleApiWithRoomCheck(base, enabled) {
  const scoped = Object.create(base);
  scoped._fetch = (url, options = {}) => {
    const path = new URL(url, 'http://local').pathname;
    if (/\/schedules(?:\/|$)/.test(path) && /^(POST|PUT|PATCH)$/i.test(options.method || '') && typeof options.body === 'string') {
      options = { ...options, body: JSON.stringify(roomCheckPayload(JSON.parse(options.body), typeof enabled === 'function' ? enabled() : enabled)) };
    }
    return base._fetch(url, options);
  };
  return scoped;
}
