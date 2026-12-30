const { spawnSync } = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const script = path.resolve(__dirname, 'update-indexer-resources');

describe('update-indexer-resources', () => {
  let dir;

  // Runs the script with fake `git`, `node` and `sleep`. `git` exits with each code in turn
  const run = (...gitExitCodes) => {
    const fake = (name, body) =>
      fs.writeFileSync(path.join(dir, name), `#!/bin/bash\n${body}\n`, {
        mode: 0o755,
      });
    fs.writeFileSync(path.join(dir, 'codes'), gitExitCodes.join('\n') + '\n');
    fake(
      'git',
      `code=$(head -1 "${dir}/codes"); sed -i.bak 1d "${dir}/codes"; exit $code`,
    );
    fake('node', '[ "$1" = "-p" ] && echo 5.0.1 || echo "download $*"');
    fake('sleep', '');
    return spawnSync('bash', [script, 'v5.0.1-rc1'], {
      encoding: 'utf8',
      env: {
        ...process.env,
        PATH: `${dir}:${process.env.PATH}`,
        SKIP_DOWNLOAD_INDEXER_RESOURCES: '',
      },
    });
  };

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'build-tools-'));
  });

  afterEach(() => {
    fs.rmSync(dir, { recursive: true });
  });

  it('keeps the requested reference after network errors', () => {
    const { status, stdout } = run(128, 128, 0);
    expect(status).toBe(0);
    expect(stdout).toContain('Resolved candidate: v5.0.1-rc1');
  });

  it('tries the next candidate when the reference does not exist', () => {
    const { status, stdout } = run(2, 0);
    expect(status).toBe(0);
    expect(stdout).toContain('Resolved candidate: 5.0.1');
  });

  it('fails without downloading when the repository stays unreachable', () => {
    const { status, stdout } = run(128, 128, 128, 128, 128, 128, 0);
    expect(status).toBe(1);
    expect(stdout).not.toContain('download');
  });
});
