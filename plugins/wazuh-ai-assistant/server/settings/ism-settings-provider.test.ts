import assert from 'node:assert/strict';
import {
  IsmSettingsProvider,
  RetentionNotRestoredError,
} from './ism-settings-provider';
import { CONVERSATION_SESSIONS_ISM_POLICY_ID } from '../../common/constants';

/**
 * `IsmSettingsProvider` never touches OpenSearch except through `transport.request`, always as
 * the current user (reads and writes alike — see `opensearch-user.ts`), so this fakes exactly
 * that one seam. The `fakeContext` helper still keeps an `internal` slot separate from `current`
 * so a future re-introduction of that split would be caught here too, but every case below drives
 * the provider through `current`.
 */

type RequestCall = { method: string; path: string; body?: unknown };

function fakeContext(handlers: {
  internal?: (call: RequestCall) => Promise<{ body: unknown }>;
  current?: (call: RequestCall) => Promise<{ body: unknown }>;
}) {
  const notFound = () => Promise.reject({ statusCode: 404 });
  return {
    core: {
      opensearch: {
        client: {
          asInternalUser: {
            transport: { request: handlers.internal ?? notFound },
          },
          asCurrentUser: {
            transport: { request: handlers.current ?? notFound },
          },
        },
      },
    },
  } as unknown as Parameters<IsmSettingsProvider['getSettings']>[0];
}

const policyBody = (minIndexAge: string) => ({
  policy: {
    states: [
      {
        name: 'hot',
        transitions: [
          { state_name: 'delete', conditions: { min_index_age: minIndexAge } },
        ],
      },
      { name: 'delete', transitions: [] },
    ],
  },
  _seq_no: 5,
  _primary_term: 2,
});

test('getSettings: extracts conversationRetentionDays from the fetched policy', async () => {
  const provider = new IsmSettingsProvider();
  const context = fakeContext({
    current: () => Promise.resolve({ body: policyBody('7d') }),
  });
  assert.deepEqual(await provider.getSettings(context), {
    conversationRetentionDays: 7,
  });
});

test('getSettings: returns undefined when the policy is not found', async () => {
  const provider = new IsmSettingsProvider();
  const context = fakeContext({});
  assert.equal(await provider.getSettings(context), undefined);
});

test('createDefaults: echoes its own defaults without writing anything', async () => {
  const provider = new IsmSettingsProvider();
  const calls: RequestCall[] = [];
  const context = fakeContext({
    current: call => {
      calls.push(call);
      return Promise.resolve({ body: {} });
    },
  });
  const result = await provider.createDefaults(context);
  assert.deepEqual(result, provider.defaults);
  assert.equal(calls.length, 0);
});

test('updateSettings: PUTs the updated policy with concurrency tokens, then moves affected indices', async () => {
  const provider = new IsmSettingsProvider();
  const calls: RequestCall[] = [];
  const context = fakeContext({
    current: call => {
      calls.push(call);
      if (call.method === 'GET') {
        return Promise.resolve({ body: policyBody('7d') });
      }
      return Promise.resolve({ body: {} });
    },
  });

  const result = await provider.updateSettings(context, {
    conversationRetentionDays: 30,
  });

  assert.deepEqual(result, { conversationRetentionDays: 30 });
  assert.equal(calls.length, 3);

  const [getCall, putCall, changePolicyCall] = calls;
  assert.equal(getCall.method, 'GET');
  assert.equal(putCall.method, 'PUT');
  assert.match(
    putCall.path,
    new RegExp(
      `^/_plugins/_ism/policies/${CONVERSATION_SESSIONS_ISM_POLICY_ID}\\?if_seq_no=5&if_primary_term=2$`,
    ),
  );
  assert.equal(
    (putCall.body as { policy: { states: unknown[] } }).policy.states.length,
    2,
  );

  assert.equal(changePolicyCall.method, 'POST');
  assert.match(changePolicyCall.path, /^\/_plugins\/_ism\/change_policy\//);
  assert.deepEqual(changePolicyCall.body, {
    policy_id: CONVERSATION_SESSIONS_ISM_POLICY_ID,
  });
});

test('updateSettings: throws when the policy is not found', async () => {
  const provider = new IsmSettingsProvider();
  const context = fakeContext({});
  await assert.rejects(
    provider.updateSettings(context, { conversationRetentionDays: 30 }),
    /was not found/,
  );
});

test('updateSettings: puts the previous policy back when the indices cannot be moved', async () => {
  const provider = new IsmSettingsProvider();
  const calls: RequestCall[] = [];
  const forbidden = {
    statusCode: 403,
    message: 'no permissions for [ism/managedindex/change]',
  };
  const context = fakeContext({
    current: call => {
      calls.push(call);
      if (call.method === 'GET') {
        return Promise.resolve({ body: policyBody('7d') });
      }
      if (call.method === 'POST') {
        return Promise.reject(forbidden);
      }
      return Promise.resolve({ body: { _seq_no: 6, _primary_term: 2 } });
    },
  });

  await assert.rejects(
    provider.updateSettings(context, { conversationRetentionDays: 6 }),
    error => error === forbidden,
  );

  assert.deepEqual(
    calls.map(call => call.method),
    ['GET', 'PUT', 'POST', 'PUT', 'POST'],
  );
  const restoreCall = calls[3];
  assert.match(restoreCall.path, /\?if_seq_no=6&if_primary_term=2$/);
  assert.deepEqual(restoreCall.body, { policy: policyBody('7d').policy });
});

test('updateSettings: reports the original error and the failed restore', async () => {
  const provider = new IsmSettingsProvider();
  const forbidden = Object.assign(
    new Error('no permissions for [ism/managedindex/change]'),
    { statusCode: 403 },
  );
  let puts = 0;
  const context = fakeContext({
    current: call => {
      if (call.method === 'GET') {
        return Promise.resolve({ body: policyBody('7d') });
      }
      if (call.method === 'POST') {
        return Promise.reject(forbidden);
      }
      puts += 1;
      return puts === 1
        ? Promise.resolve({ body: { _seq_no: 6, _primary_term: 2 } })
        : Promise.reject({ statusCode: 409 });
    },
  });

  await assert.rejects(
    provider.updateSettings(context, { conversationRetentionDays: 6 }),
    error =>
      error instanceof RetentionNotRestoredError && error.cause === forbidden,
  );
  assert.equal(puts, 2);
});

test('updateSettings: writes nothing when the retention is unchanged', async () => {
  const provider = new IsmSettingsProvider();
  const calls: RequestCall[] = [];
  const context = fakeContext({
    current: call => {
      calls.push(call);
      return Promise.resolve({ body: policyBody('7d') });
    },
  });

  const result = await provider.updateSettings(context, {
    conversationRetentionDays: 7,
  });

  assert.deepEqual(result, { conversationRetentionDays: 7 });
  assert.deepEqual(
    calls.map(call => call.method),
    ['GET'],
  );
});

test('updateSettings: does not throw for the default retention when the policy is not found', async () => {
  const provider = new IsmSettingsProvider();
  const context = fakeContext({});
  assert.deepEqual(
    await provider.updateSettings(context, provider.defaults),
    provider.defaults,
  );
});

test('updateSettings: puts the previous policy back when some indices are not moved', async () => {
  const provider = new IsmSettingsProvider();
  const calls: RequestCall[] = [];
  const context = fakeContext({
    current: call => {
      calls.push(call);
      if (call.method === 'GET') {
        return Promise.resolve({ body: policyBody('7d') });
      }
      if (call.method === 'POST') {
        return Promise.resolve({
          body: {
            updated_indices: 1,
            failures: true,
            failed_indices: [
              {
                index_name: '.ds-sessions-000001',
                reason: 'This index is not being managed',
              },
            ],
          },
        });
      }
      return Promise.resolve({ body: { _seq_no: 6, _primary_term: 2 } });
    },
  });

  await assert.rejects(
    provider.updateSettings(context, { conversationRetentionDays: 6 }),
    /\.ds-sessions-000001 \(This index is not being managed\)/,
  );

  assert.deepEqual(
    calls.map(call => call.method),
    ['GET', 'PUT', 'POST', 'PUT', 'POST'],
  );
  assert.match(calls[3].path, /\?if_seq_no=6&if_primary_term=2$/);
  assert.deepEqual(calls[3].body, { policy: policyBody('7d').policy });
});

test('updateSettings: 0 removes a deletion age that is not in whole days', async () => {
  const provider = new IsmSettingsProvider();
  const calls: RequestCall[] = [];
  const context = fakeContext({
    current: call => {
      calls.push(call);
      return Promise.resolve({
        body: call.method === 'GET' ? policyBody('168h') : {},
      });
    },
  });

  await provider.updateSettings(context, { conversationRetentionDays: 0 });

  assert.deepEqual(
    calls.map(call => call.method),
    ['GET', 'PUT', 'POST'],
  );
  assert.deepEqual(
    (calls[1].body as ReturnType<typeof policyBody>).policy.states[0]
      .transitions,
    [],
  );
});
