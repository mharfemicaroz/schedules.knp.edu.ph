export function updateCourseLoadingRoute(current, changes) {
  const next = new URLSearchParams(current);
  for (const [key, value] of Object.entries(changes)) {
    if (value == null || value === '') next.delete(key);
    else next.set(key, String(value));
  }
  return next;
}

export function courseLoadingTab(params, allowedViews) {
  const tab = params.get('tab');
  return allowedViews.includes(tab) ? tab : allowedViews[0] || 'blocks';
}
