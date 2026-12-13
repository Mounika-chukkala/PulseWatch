jest.mock('../src/models/Service', () => ({
  find: jest.fn(),
}));

jest.mock('../src/services/checkerService', () => ({
  checkService: jest.fn(),
}));

jest.mock('../src/services/incidentService', () => ({
  processCheckResult: jest.fn(),
}));

const Service = require('../src/models/Service');
const { checkService } = require('../src/services/checkerService');
const { processCheckResult } = require('../src/services/incidentService');
const { isDue, runDueChecks } = require('../src/jobs/scheduler');

describe('scheduler', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('treats a never-checked service as due and waits out the interval', () => {
    const now = 1_000_000;
    expect(isDue({ isPaused: false, intervalSec: 60, lastCheckedAt: null }, now)).toBe(true);
    expect(isDue({ isPaused: true, intervalSec: 60, lastCheckedAt: null }, now)).toBe(false);
    expect(
      isDue({ isPaused: false, intervalSec: 60, lastCheckedAt: new Date(now - 59_000) }, now),
    ).toBe(false);
    expect(
      isDue({ isPaused: false, intervalSec: 60, lastCheckedAt: new Date(now - 60_000) }, now),
    ).toBe(true);
  });

  test('checks only services that are due', async () => {
    const due = { _id: 'due', isPaused: false, intervalSec: 30, lastCheckedAt: null };
    const recent = {
      _id: 'recent',
      isPaused: false,
      intervalSec: 60,
      lastCheckedAt: new Date(),
    };
    Service.find.mockResolvedValue([due, recent]);
    checkService.mockResolvedValue({ success: true, statusCode: 200, responseMs: 12, error: null });
    processCheckResult.mockResolvedValue();

    await expect(runDueChecks()).resolves.toEqual({ skipped: false, checked: 1 });
    expect(Service.find).toHaveBeenCalledWith({ isPaused: false });
    expect(checkService).toHaveBeenCalledTimes(1);
    expect(checkService).toHaveBeenCalledWith(due);
    expect(processCheckResult).toHaveBeenCalledWith(due, expect.objectContaining({ success: true }));
  });

  test('skips a tick that is already running', async () => {
    let release;
    Service.find.mockImplementation(
      () =>
        new Promise((resolve) => {
          release = resolve;
        }),
    );

    const first = runDueChecks();
    const second = await runDueChecks();

    expect(second).toEqual({ skipped: true, checked: 0 });
    release([]);
    await expect(first).resolves.toEqual({ skipped: false, checked: 0 });
  });
});
