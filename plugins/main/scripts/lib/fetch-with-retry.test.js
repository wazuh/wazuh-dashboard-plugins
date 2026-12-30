const { execFile } = require('child_process');
const http = require('http');
const { promisify } = require('util');

// jsdom has no fetch, so the helper runs in its own Node process, as in the build
const script = `
  const { fetchWithRetry } = require(${JSON.stringify(
    require.resolve('./fetch-with-retry'),
  )});
  fetchWithRetry(process.argv[1], JSON.parse(process.argv[2])).then(
    (content) => process.stdout.write(content),
    (error) => { console.error(error.message); process.exit(1); }
  );
`;
const run = (url, options) =>
  promisify(execFile)(process.execPath, [
    '-e',
    script,
    url,
    JSON.stringify(options),
  ]);

const ok = (req, res) => res.end('content');
const status = code => (req, res) => res.writeHead(code).end();
const reset = req => req.socket.resetAndDestroy();
const stall = () => {};
const resetMidBody = (req, res) => {
  res.writeHead(200, { 'content-length': 100 });
  res.write('partial', () => req.socket.resetAndDestroy());
};

describe('fetchWithRetry', () => {
  let server;
  let requests;

  // Answers each request with the next handler, repeating the last one
  const serve = async (...handlers) => {
    requests = 0;
    server = http.createServer((req, res) =>
      handlers[Math.min(requests++, handlers.length - 1)](req, res),
    );
    await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
    return `http://127.0.0.1:${server.address().port}/file`;
  };

  afterEach(async () => {
    server.closeAllConnections();
    await new Promise(resolve => server.close(resolve));
  });

  it.each([
    ['a connection reset', reset],
    ['a reset in the middle of the body', resetMidBody],
    ['a stalled connection', stall],
    ['a 503', status(503)],
    ['a 403', status(403)],
    ['a 429', status(429)],
  ])('recovers from %s', async (_, failure) => {
    const url = await serve(failure, ok);
    const { stdout } = await run(url, { baseDelay: 1, timeout: 500 });
    expect(stdout).toBe('content');
    expect(requests).toBe(2);
  });

  it('fails at once on a 404', async () => {
    const url = await serve(status(404));
    await expect(run(url, { baseDelay: 1 })).rejects.toMatchObject({
      stderr: `HTTP 404 fetching ${url}\n`,
    });
    expect(requests).toBe(1);
  });

  it('gives up after the last retry and reports the network error', async () => {
    const url = await serve(reset);
    const { stderr } = await run(url, { maxRetries: 2, baseDelay: 1 }).catch(
      error => error,
    );
    expect(stderr).toMatch(
      /Retrying in 1ms.*\n.*Retrying in 2ms.*\n.*ECONNRESET\n$/,
    );
    expect(requests).toBe(3);
  });

  it.each([
    ['retry-after', () => '1', 1000],
    ['x-ratelimit-reset', () => String(Math.ceil(Date.now() / 1000) + 1), 2000],
  ])('waits for the time in %s', async (header, getValue, maxWait) => {
    const url = await serve(
      (req, res) => res.writeHead(429, { [header]: getValue() }).end(),
      ok,
    );
    const { stderr } = await run(url, { baseDelay: 1 });
    const wait = Number(stderr.match(/Retrying in (\d+)ms/)[1]);
    expect(wait).toBeGreaterThan(500);
    expect(wait).toBeLessThanOrEqual(maxWait);
  });

  it('limits the wait the server asks for', async () => {
    const url = await serve(
      (req, res) => res.writeHead(429, { 'retry-after': '3600' }).end(),
      ok,
    );
    const { stdout, stderr } = await run(url, { maxWait: 10 });
    expect(stderr).toContain('Retrying in 10ms');
    expect(stdout).toBe('content');
  });
});
