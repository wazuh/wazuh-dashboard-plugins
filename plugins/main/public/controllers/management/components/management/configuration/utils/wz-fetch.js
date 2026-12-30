/*
 * Wazuh app - Fetch API function and utils.
 * Copyright (C) 2015-2022 Wazuh, Inc.
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * Find more information about this on the LICENSE file.
 */

import { i18n } from '@osd/i18n';
import { WzRequest } from '../../../../../../react-services/wz-request';
import { delayAsPromise } from '../../../../../../../common/utils';

// The notice this module shows while a node restarts. The header callout
// needs to tell it apart to show its spinner, and the text is translated,
// so it can't match on the copy.
let currentRestartingNotice;

export const isRestartingNotice = notice =>
  Boolean(notice) && notice === currentRestartingNotice;

/**
 * Check daemons status using cluster endpoints
 * @returns {Promise<object>}
 */
export const checkDaemons = async () => {
  try {
    // First get the local node info
    const localNodeInfo = await WzRequest.apiReq(
      'GET',
      '/cluster/local/info',
      {},
    );
    const nodeId = localNodeInfo.data.data.affected_items[0].node;

    // Then check daemons status for this node
    const daemonsStatus = await WzRequest.apiReq(
      'GET',
      `/cluster/${nodeId}/status`,
      {},
      { checkCurrentApiIsUp: false },
    );
    const daemons =
      ((((daemonsStatus || {}).data || {}).data || {}).affected_items ||
        [])[0] || {};

    const modulesd = daemons?.['wazuh-manager-modulesd']?.running === true;
    const wazuhdb = daemons?.['wazuh-manager-db']?.running === true;

    // In cluster by default, always check clusterd daemon
    const clusterd = daemons?.['wazuh-manager-clusterd']?.running === true;

    const isValid = modulesd && wazuhdb && clusterd;

    if (isValid) {
      return { isValid };
    } else {
      console.warn('Server not ready yet');
    }
  } catch (error) {
    throw error;
  }
};

/**
 * Make ping to Wazuh API
 * @param updateWazuhNotReadyYet
 * @param {number} [tries=30] Tries
 * @return {Promise}
 */
export const makePing = async (updateWazuhNotReadyYet, tries = 30) => {
  try {
    let isValid = false;
    while (tries--) {
      await delayAsPromise(2000);
      try {
        const daemonCheck = await checkDaemons();
        isValid = daemonCheck?.isValid;
        if (isValid) {
          updateWazuhNotReadyYet('');
          break;
        }
      } catch (error) {
        console.error(error);
      }
    }
    if (!isValid) {
      throw new Error('Not recovered');
    }
    return Promise.resolve('Wazuh is ready');
  } catch (error) {
    throw new Error(
      i18n.translate('wazuh.configuration.wzFetch.serverNotRecovered', {
        defaultMessage: 'Server could not be recovered.',
      }),
    );
  }
};

/**
 * Fetch the manager configuration file of a node, as it is written.
 * @param {string} node Cluster node name
 * @returns {Promise<string>} YAML text
 */
export const fetchManagerConfiguration = async node => {
  const response = await WzRequest.apiReq(
    'GET',
    `/cluster/${node}/configuration`,
    { params: { raw: true } },
  );

  if (typeof response?.data !== 'string') {
    throw new Error(
      i18n.translate('wazuh.configuration.wzFetch.fetchFileError', {
        defaultMessage: 'Could not fetch configuration file',
      }),
    );
  }

  return response.data;
};

/**
 * Restart a node
 * @param {} selectedNode Cluster Node
 * @param updateWazuhNotReadyYet
 */
export const restartNodeSelected = async (
  selectedNode,
  updateWazuhNotReadyYet,
) => {
  try {
    const notice = i18n.translate(
      'wazuh.configuration.wzFetch.restartingNode',
      {
        defaultMessage: 'Restarting {nodeName}, please wait.',
        values: { nodeName: selectedNode },
      },
    );
    currentRestartingNotice = notice;
    updateWazuhNotReadyYet(notice);
    await restartNode(selectedNode);
    return await makePing(updateWazuhNotReadyYet);
  } catch (error) {
    throw error;
  }
};

/**
 * Restart cluster
 * @returns {object|Promise}
 */
export const restartCluster = async () => {
  try {
    const validationError = await WzRequest.apiReq(
      'GET',
      `/cluster/configuration/validation`,
      {},
    );

    const isOk = validationError.status === 'OK';
    if (!isOk && validationError.detail) {
      const str = validationError.detail;
      throw new Error(str);
    }
    await WzRequest.apiReq('PUT', `/cluster/restart`, {
      delay: 15000,
    });
    return {
      data: {
        data: 'Restarting cluster',
      },
    };
  } catch (error) {
    throw error;
  }
};

/**
 * Restart a cluster node
 * @returns {object|Promise}
 */
export const restartNode = async node => {
  try {
    const node_param =
      node && typeof node == 'string' ? `?nodes_list=${node}` : '';

    const validationError = await WzRequest.apiReq(
      'GET',
      `/cluster/configuration/validation`,
      {},
    );

    const isOk = validationError.status === 200;
    if (!isOk && validationError.detail) {
      const str = validationError.detail;
      throw new Error(str);
    }
    const result = await WzRequest.apiReq(
      'PUT',
      `/cluster/restart${node_param}`,
      { delay: 15000 },
    );

    return result;
  } catch (error) {
    throw error;
  }
};

/**
 * Replace the manager configuration file of a node. The manager validates the
 * text first, and rejects the request without changing the file.
 * @param {string} node Cluster node name
 * @param {string} text YAML text
 */
export const saveManagerConfiguration = async (node, text) => {
  await WzRequest.apiReq('PUT', `/cluster/${node}/configuration`, {
    body: text,
    origin: 'raw',
  });
};

/**
 * Check the configuration files of all the nodes. Rejects with the reason when
 * one of them is not valid.
 */
export const validateClusterConfiguration = async () => {
  await WzRequest.apiReq('GET', '/cluster/configuration/validation', {});
};

/**
 * Get cluster nodes
 */
export const clusterNodes = async () => {
  try {
    const result = await WzRequest.apiReq('GET', `/cluster/nodes`, {});
    return result;
  } catch (error) {
    throw error;
  }
};
