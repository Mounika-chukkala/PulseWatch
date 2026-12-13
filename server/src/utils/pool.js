async function mapWithConcurrency(items, limit, worker) {
  if (items.length === 0) return;

  const queue = items.slice();
  const workers = Math.max(1, Math.min(limit, items.length));

  async function run() {
    while (queue.length > 0) {
      const item = queue.shift();
      await worker(item);
    }
  }

  await Promise.all(Array.from({ length: workers }, () => run()));
}

module.exports = { mapWithConcurrency };
