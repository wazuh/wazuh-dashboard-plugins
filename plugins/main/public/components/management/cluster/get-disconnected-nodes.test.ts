/* eslint-disable camelcase -- `node_name` is the field name of the server API */
import { getDisconnectedNodes } from './get-disconnected-nodes';

describe('getDisconnectedNodes', () => {
  it('returns the nodes used by agents that are not connected', () => {
    expect(
      getDisconnectedNodes(
        [{ name: 'master' }],
        [
          { node_name: 'master', count: 3 },
          { node_name: 'worker1', count: 2 },
        ],
      ),
    ).toEqual([{ name: 'worker1', agents: 2 }]);
  });

  it('returns nothing when every node is connected', () => {
    expect(
      getDisconnectedNodes(
        [{ name: 'master' }, { name: 'worker1' }],
        [
          { node_name: 'master', count: 1 },
          { node_name: 'worker1', count: 1 },
        ],
      ),
    ).toEqual([]);
  });

  it('ignores agents without a node', () => {
    expect(
      getDisconnectedNodes(
        [{ name: 'master' }],
        [{ node_name: 'unknown', count: 4 }, { count: 1 }],
      ),
    ).toEqual([]);
  });
});
