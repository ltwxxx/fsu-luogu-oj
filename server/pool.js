// Accepted submissions live in SQLite. Only the queue order and transient progress are in RAM.
const MAX_WAITING = 100;
const MAX_PER_STUDENT = 2;
const busy = message => Object.assign(new Error(message), { statusCode: 429 });

function createWorkerPool(maxConcurrent, store, judge) {
  const waiting = [];
  const running = new Map();
  let active = 0;

  function pump() {
    while (active < maxConcurrent && waiting.length) {
      const job = waiting.shift();
      active++;
      const progress = { status: 'JUDGING', completed: 0 };
      if (job.id) running.set(job.id, progress);
      Promise.resolve().then(() => job.fn(progress))
        .finally(() => {
          active--;
          if (job.id) running.delete(job.id);
          pump();
        }).then(job.resolve, job.reject);
    }
  }

  function schedule(id, fn) {
    return new Promise((resolve, reject) => {
      waiting.push({ id, fn, resolve, reject });
      pump();
    });
  }

  function processRecord(id) {
    const task = schedule(id, async progress => {
      const sub = store.getSubmission(id);
      const problem = store.getProblem(sub.problemId);
      let result;
      try {
        if (!problem) throw new Error('Problem unavailable');
        result = await judge({
          problem, testdataDir: store.getProblemTestdataDir(sub.problemId),
          language: sub.language, code: sub.code, enableO2: sub.enableO2,
          onProgress(completed, total) { Object.assign(progress, { completed, total }); }
        });
      } catch (error) {
        console.error('[judge]', id, error.message);
        result = { status: 'SE', score: 0, cases: [], totalTimeMs: 0, maxMemoryKb: 0,
          compileOutput: '评测服务异常，请联系管理员重测。' };
      }
      return store.history.finish(id, result);
    });
    // A failed commit leaves the durable job queued for recovery, never a phantom success.
    task.catch(error => console.error('[result persistence]', id, error.message));
    return task;
  }

  return {
    recover() {
      for (const id of store.history.pendingIds()) processRecord(id);
    },
    submit(data) {
      if (waiting.length >= MAX_WAITING) throw busy('评测队列已满，请稍后重试');
      if (store.history.pendingForUser(data.userId) >= MAX_PER_STUDENT) {
        throw busy('已有两份代码等待评测，请先查看评测记录');
      }
      const id = store.history.enqueue(data);
      return { id, task: processRecord(id) };
    },
    run(fn) {
      // IDE runs and admin rejudges must not occupy the last 50 waiting places.
      if (waiting.length >= MAX_WAITING - 50) throw busy('当前评测较多，请稍后再自测或重测');
      return schedule(null, fn);
    },
    progress(id) {
      if (running.has(id)) return running.get(id);
      const index = waiting.findIndex(job => job.id === id);
      if (index >= 0) return { status: 'QUEUED', position: index + 1 };
      const status = store.history.status(id);
      return status ? { status } : null;
    },
    stats() {
      return { maxConcurrent, active, queued: waiting.length, maxWaiting: MAX_WAITING };
    }
  };
}

module.exports = createWorkerPool;
