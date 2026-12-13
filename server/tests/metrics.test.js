const { calcAverage, calcMttr, calcUptimePct } = require('../src/services/metricsService');

describe('metrics calculations', () => {
  test('measures uptime as successful checks divided by total checks', () => {
    expect(calcUptimePct(2, 3)).toBe(66.7);
    expect(calcUptimePct(1, 2)).toBe(50);
    expect(calcUptimePct(0, 4)).toBe(0);
  });

  test('returns null uptime and MTTR when there is no data', () => {
    expect(calcUptimePct(0, 0)).toBeNull();
    expect(calcMttr([])).toBeNull();
    expect(calcAverage(0, 0)).toBeNull();
  });

  test('averages resolved incident durations for MTTR', () => {
    expect(calcMttr([1000, 3000])).toBe(2000);
    expect(calcAverage(10, 4)).toBe(3);
  });
});
