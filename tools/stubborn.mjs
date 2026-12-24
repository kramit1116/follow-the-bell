// Offline audio that is paused and resumed can now and then stall for ever. Give a job a time limit, and another go.
/* global setTimeout, clearTimeout */

/** `job()` with `ms` to finish. A stalled or failed try is followed by another, `tries` in all. */
export async function stubborn(job, ms, tries = 2, between = async () => {}) {
  for (let left = tries; ; left--) {
    let timer;
    try {
      return await Promise.race([job(), new Promise((_, no) => { timer = setTimeout(() => no(new Error('stalled')), ms); })]);
    } catch (e) {
      if (left <= 1) throw e;
      await between();
    } finally {
      clearTimeout(timer);
    }
  }
}
