const { inspectUrl, isBlockedIp } = require('../src/utils/urlGuard');

describe('isBlockedIp', () => {
  test('blocks loopback, private, and link-local addresses', () => {
    const blocked = [
      '127.0.0.1',
      '127.0.0.2',
      '10.1.2.3',
      '192.168.1.20',
      '172.16.0.1',
      '172.31.255.255',
      '169.254.169.254',
      '0.0.0.0',
      '::1',
      'fc00::1',
      'fd12::1',
      'fe80::1',
      '::ffff:127.0.0.1',
      '::ffff:7f00:1',
    ];

    for (const address of blocked) {
      expect(isBlockedIp(address)).toBe(true);
    }
  });

  test('allows public addresses', () => {
    const allowed = ['8.8.8.8', '1.1.1.1', '172.15.5.5', '172.32.0.1', '2001:4860:4860::8888', '::ffff:8.8.8.8'];

    for (const address of allowed) {
      expect(isBlockedIp(address)).toBe(false);
    }
  });
});

describe('inspectUrl', () => {
  const publicLookup = async () => [{ address: '1.1.1.1', family: 4 }];

  test('rejects non-http URLs and embedded credentials', async () => {
    expect((await inspectUrl('file:///etc/passwd')).ok).toBe(false);
    expect((await inspectUrl('ftp://example.com')).ok).toBe(false);
    expect((await inspectUrl('http://user:secret@example.com', { lookup: publicLookup })).ok).toBe(false);
    expect((await inspectUrl('not a url')).ok).toBe(false);
  });

  test('rejects private targets unless local development explicitly allows them', async () => {
    expect((await inspectUrl('http://127.0.0.1/admin')).ok).toBe(false);
    expect((await inspectUrl('http://2130706433/')).ok).toBe(false);
    expect((await inspectUrl('http://[::1]/')).ok).toBe(false);
    expect((await inspectUrl('http://localhost/health', { lookup: publicLookup })).ok).toBe(false);
    expect(
      (
        await inspectUrl('http://example.com', {
          lookup: async () => [{ address: '10.0.0.5', family: 4 }],
        })
      ).ok,
    ).toBe(false);

    const allowed = await inspectUrl('http://127.0.0.1:3000/health', { allowPrivateTargets: true });
    expect(allowed.ok).toBe(true);
    expect(allowed.addresses[0].address).toBe('127.0.0.1');
  });

  test('accepts a hostname that resolves only to public addresses', async () => {
    const result = await inspectUrl('https://example.com/status', { lookup: publicLookup });

    expect(result.ok).toBe(true);
    expect(result.href).toBe('https://example.com/status');
    expect(result.addresses).toEqual([{ address: '1.1.1.1', family: 4 }]);
  });

  test('rejects a hostname that cannot be resolved', async () => {
    const result = await inspectUrl('http://example.com', {
      lookup: async () => {
        throw new Error('ENOTFOUND');
      },
    });

    expect(result).toEqual({ ok: false, reason: 'Could not resolve host' });
  });
});
