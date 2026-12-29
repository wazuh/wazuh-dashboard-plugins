/** @jest-environment node */
/* eslint-disable camelcase -- OpenSearch documents, responses and query DSL */
import { Router } from '../../../../src/core/server/http/router/router';
import { HttpServer } from '../../../../src/core/server/http/http_server';
import { loggingSystemMock } from '../../../../src/core/server/logging/logging_system.mock';
import { ByteSizeValue } from '@osd/config-schema';
import supertest from 'supertest';
import { SbomRoutes } from './sbom';
import {
  SBOM_AGENT_ROUTE,
  SBOM_MAX_PACKAGES,
} from '../../common/sbom/constants';

const loggingService = loggingSystemMock.create();
const client = {
  createPit: jest.fn(),
  deletePit: jest.fn(),
  search: jest.fn(),
};
const context = {
  core: { opensearch: { client: { asCurrentUser: client } } },
};
let server: HttpServer;
let innerServer: { listener: import('http').Server };

beforeAll(async () => {
  const config = {
    name: 'plugin_platform',
    host: '127.0.0.1',
    maxPayload: new ByteSizeValue(1024),
    port: 10013,
    ssl: { enabled: false },
    compression: { enabled: true },
    requestId: { allowFromAnyIp: true, ipAllowlist: [] },
  } as unknown as Parameters<HttpServer['setup']>[0];
  server = new HttpServer(loggingService, 'tests');
  const router = new Router('', loggingService.get(), ((
    handler: (...args: unknown[]) => unknown,
  ) => handler.bind(null, context)) as never);
  const { registerRouter, server: innerServerTest } = await server.setup(
    config,
  );
  innerServer = innerServerTest;
  SbomRoutes(router);
  registerRouter(router);
  await server.start();
});

afterAll(() => server.stop());

const hit = (
  name: string,
  { cluster = 'c1', ...fields }: Record<string, string> = {},
) => ({
  _id: `id-${name}`,
  _source: {
    package: { name, version: '1.0', type: 'deb', vendor: ' ', ...fields },
    wazuh: {
      agent: {
        id: '001',
        name: 'web server',
        host: {
          os: { name: 'Ubuntu', platform: 'ubuntu', version: '24.04.4' },
        },
      },
      cluster: { name: cluster },
    },
  },
  sort: [name],
});

const page = (hits: object[], total = hits.length) => ({
  body: { pit_id: 'pit', hits: { total: { value: total }, hits } },
});

const get = (query = '') =>
  supertest(innerServer.listener)
    .get(`${SBOM_AGENT_ROUTE}/001${query}`)
    .buffer(true)
    .parse((response, done) => {
      let text = '';
      response.on('data', chunk => (text += chunk));
      response.on('end', () => done(null, text));
    });

beforeEach(() => {
  jest.resetAllMocks();
  client.createPit.mockResolvedValue({ body: { pit_id: 'pit' } });
  client.deletePit.mockResolvedValue({});
});

describe(`GET ${SBOM_AGENT_ROUTE}/{agentId}`, () => {
  it('describes the endpoint and its packages in CycloneDX JSON', async () => {
    client.search.mockResolvedValue(page([hit('apt')]));

    const response = await get().expect(200);
    const sbom = JSON.parse(response.body);

    expect(response.headers['content-type']).toContain(
      'application/vnd.cyclonedx+json; version=1.6',
    );
    expect(response.headers['content-disposition']).toBe(
      'attachment; filename="web_server-001.cdx.json"',
    );
    expect(sbom).toMatchObject({ bomFormat: 'CycloneDX', specVersion: '1.6' });
    expect(sbom.metadata.component).toMatchObject({
      type: 'device',
      name: 'web server',
    });
    expect(sbom.components).toEqual([
      expect.objectContaining({
        type: 'operating-system',
        name: 'ubuntu',
        version: '24.04',
      }),
      expect.objectContaining({
        type: 'library',
        name: 'apt',
        'bom-ref': 'id-apt',
        purl: 'pkg:deb/ubuntu/apt@1.0?distro=ubuntu-24.04',
      }),
    ]);
    // The agent reports a missing value as a blank
    expect(sbom.components[1]).not.toHaveProperty('supplier');
  });

  it.each(['json', 'xml'])(
    'does not state in %s that the packages have no dependencies',
    async format => {
      client.search.mockResolvedValue(page([hit('apt')]));

      const { body } = await get(`?format=${format}`).expect(200);

      expect(body).not.toContain('dependencies');
    },
  );

  it('writes XML without the characters that XML forbids', async () => {
    client.search.mockResolvedValue(
      page([hit('a & <b>\u0001', { description: '\ud800é' })]),
    );

    const { body, headers } = await get('?format=xml&specVersion=1.5').expect(
      200,
    );

    expect(headers['content-type']).toContain(
      'application/vnd.cyclonedx+xml; version=1.5',
    );
    expect(body).toContain('xmlns="http://cyclonedx.org/schema/bom/1.5"');
    expect(body).toContain('<name>a &amp; &lt;b&gt;</name>');
    expect(body).toContain('<description>é</description>');
  });

  it('reads every page and closes the point in time', async () => {
    client.search
      .mockResolvedValueOnce(page([hit('a'), hit('b')], 3))
      .mockResolvedValueOnce(page([hit('c')], 3));

    const { body } = await get().expect(200);

    expect(
      JSON.parse(body)
        .components.slice(1)
        .map(({ name }: { name: string }) => name),
    ).toEqual(['a', 'b', 'c']);
    expect(client.search.mock.calls[1][0].body.search_after).toEqual(['b']);
    expect(client.deletePit).toHaveBeenCalledWith({
      body: { pit_id: ['pit'] },
    });
  });

  it('fails instead of returning an SBOM with packages missing', async () => {
    client.search
      .mockResolvedValueOnce(page([hit('a')], 3))
      .mockResolvedValueOnce(page([], 3));

    const { body } = await get().expect(500);

    expect(JSON.parse(body).message).toBe(
      'Only 1 of the 3 packages could be read',
    );
    expect(client.search.mock.calls[0][0].allow_partial_search_results).toBe(
      false,
    );
    expect(client.deletePit).toHaveBeenCalledTimes(1);
  });

  it('rejects an agent over the package limit', async () => {
    client.search.mockResolvedValue(page([hit('a')], SBOM_MAX_PACKAGES + 1));

    await get().expect(422);
  });

  it('does not mix the agents of two clusters that share an id', async () => {
    client.search.mockResolvedValue(
      page([hit('a'), hit('b', { cluster: 'c2' })]),
    );

    const { body } = await get().expect(409);

    expect(JSON.parse(body).message).toContain('c1, c2');
  });

  it('filters by cluster', async () => {
    client.search.mockResolvedValue(page([hit('a')]));

    await get('?cluster=c1').expect(200);

    expect(client.search.mock.calls[0][0].body.query.bool.filter).toEqual([
      { term: { 'wazuh.agent.id': '001' } },
      { term: { 'wazuh.cluster.name': 'c1' } },
    ]);
  });

  it('answers 404 when the agent has no packages', async () => {
    client.search.mockResolvedValue(page([]));

    await get().expect(404);
  });

  it('passes on that the user cannot read the index', async () => {
    client.createPit.mockRejectedValue({
      message: 'security_exception',
      meta: { statusCode: 403, body: { error: { reason: 'no permissions' } } },
    });

    const { body } = await get().expect(403);

    expect(JSON.parse(body).message).toBe('no permissions');
    expect(client.search).not.toHaveBeenCalled();
  });

  it.each(['?format=pdf', '?specVersion=9.9', '?unknown=1'])(
    'rejects the query %s',
    async query => {
      await get(query).expect(400);

      expect(client.createPit).not.toHaveBeenCalled();
    },
  );
});
