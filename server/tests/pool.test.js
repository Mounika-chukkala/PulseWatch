const { mapWithConcurrency } = require('../src/utils/pool');

describe('mapWithConcurrency', () => {
  test('does nothing for an empty list', async () => {
    const worker = jest.fn();
    await mapWithConcurrency([], 2, worker);
    expect(worker).not.toHaveBeenCalled();
  });

  test('runs at most the requested number of jobs at once', async () => {
    let active = 0;
    let peak = 0;

    await mapWithConcurrency([1, 2, 3, 4, 5, 6], 2, async () => {
      active += 1;
      peak = Math.max(peak, active);
      await new Promise((resolve) => setTimeout(resolve, 20));
      active -= 1;
    });

    expect(peak).toBe(2);
  });
});
