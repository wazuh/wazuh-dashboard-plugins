/* eslint-disable camelcase -- `node_name` is the field name of the server API */
export interface DistinctNodeItem {
  node_name?: string;
  count?: number;
}

/**
 * The manager lists only the nodes that are connected to the master, so a
 * stopped worker disappears from the list. The agents keep reporting the node
 * they are registered to, so a node name used by agents that is not in the list
 * of connected nodes is a node that is not connected.
 */
export const getDisconnectedNodes = (
  connectedNodes: { name?: string }[],
  agentNodes: DistinctNodeItem[],
): { name: string; agents: number }[] => {
  const connected = new Set(connectedNodes.map(node => node.name));
  return agentNodes
    .filter(
      item =>
        typeof item.node_name === 'string' &&
        item.node_name !== '' &&
        item.node_name !== 'unknown' &&
        !connected.has(item.node_name),
    )
    .map(item => ({
      name: item.node_name as string,
      agents: Number(item.count ?? 0),
    }));
};
