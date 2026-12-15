export async function lockAllSchedules({ schoolyear, semester, lockBatch, onProgress }) {
  let afterId = 0, throughId, locked = 0;
  for (;;) {
    let result;
    for (let attempt = 0; ; attempt++) {
      try { result = await lockBatch({ schoolyear, semester, afterId, throughId }); break; }
      catch (error) {
        let retryable = false;
        try { retryable = JSON.parse(error.body || '{}').retryable === true; } catch {}
        if (!retryable || attempt >= 3) throw error;
        await new Promise(resolve => setTimeout(resolve, 400 * (attempt + 1)));
      }
    }
    locked += Number(result.locked) || 0;
    const progress = { ...result, locked, percent: result.done ? 100 : Math.min(99, Math.floor(result.processed / Math.max(1, result.total) * 100)) };
    onProgress(progress);
    if (result.done) return progress;
    if (!(result.nextAfterId > afterId)) throw new Error('Locking stopped because progress did not advance. Retry to finish remaining schedules.');
    afterId = result.nextAfterId;
    throughId = result.throughId;
  }
}
