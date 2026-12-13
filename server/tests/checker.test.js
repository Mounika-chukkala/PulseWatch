const http = require('node:http');
const { checkService } = require('../src/services/checkerService');

describe('checkService', () => {
  let server;
  let baseUrl;

  beforeAll(async () => {
    server = http.createServer((req, res) => {
      if (req.url === '/redirect') {
        res.writeHead(302, { Location: 'http://127.0.0.1/secret' });
        res.end();
        return;
      }

      res.writeHead(req.method === 'HEAD' ? 204 : 201);
      res.end(req.method === 'HEAD' ? undefined : 'ok');
    });

    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    baseUrl = `http://127.0.0.1:${server.address().port}`;
  });

  afterAll(async () => {
    await new Promise((resolve) => server.close(resolve));
  });

  test('succeeds only when the status matches and does not follow redirects', async () => {
    const success = await checkService({
      url: `${baseUrl}/health`,
      method: 'GET',
      timeoutMs: 2000,
      expectedStatus: 201,
    });
    expect(success.success).toBe(true);
    expect(success.statusCode).toBe(201);
    expect(success.error).toBeNull();

    const head = await checkService({
      url: `${baseUrl}/health`,
      method: 'HEAD',
      timeoutMs: 2000,
      expectedStatus: 204,
    });
    expect(head.success).toBe(true);
    expect(head.statusCode).toBe(204);

    const redirect = await checkService({
      url: `${baseUrl}/redirect`,
      method: 'GET',
      timeoutMs: 2000,
      expectedStatus: 200,
    });
    expect(redirect.success).toBe(false);
    expect(redirect.statusCode).toBe(302);
  });

  test('returns a failed result instead of throwing when the target is unsafe or unreachable', async () => {
    const unsafe = await checkService(
      { url: 'http://127.0.0.1/secret', method: 'GET', timeoutMs: 1000, expectedStatus: 200 },
      { allowPrivateTargets: false },
    );
    expect(unsafe.success).toBe(false);
    expect(unsafe.error).toMatch(/not allowed/i);

    const refused = await checkService({
      url: 'http://127.0.0.1:1/',
      method: 'GET',
      timeoutMs: 1000,
      expectedStatus: 200,
    });
    expect(refused.success).toBe(false);
    expect(refused.error).toEqual(expect.any(String));
  });
});
