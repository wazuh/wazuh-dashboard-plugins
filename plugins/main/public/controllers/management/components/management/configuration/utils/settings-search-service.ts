/*
 * Wazuh app - Unified fetch wrapper backing the Configuration search box.
 * Copyright (C) 2015-2026 Wazuh, Inc.
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * Find more information about this on the LICENSE file.
 */

import { get } from 'lodash';
import { getAgentReportedConfiguration } from './agent-config-service';
import type { SearchableSettingEntry } from './searchable-settings-registry';

export interface SettingsSearchData {
  /** Registry field id -> resolved value. */
  values: Record<string, unknown>;
}

/**
 * A thin pass-through/reshape over the existing
 * `getAgentReportedConfiguration` -- no new agent request logic.
 */
const fetchAgentData = async (
  agentId: string,
  registry: SearchableSettingEntry[],
): Promise<SettingsSearchData> => {
  const report = await getAgentReportedConfiguration(agentId);
  const content = report?.content ?? {};
  const values: Record<string, unknown> = {};
  for (const entry of registry) {
    if (entry.appliesTo !== 'agent') {
      continue;
    }
    // A field resolves to a scalar, a list resolves to its raw array --
    // both share the same agentPath/agentExtract shape, so this is generic.
    if (entry.agentExtract) {
      values[entry.id] = entry.agentExtract(content);
    } else if (entry.agentPath) {
      values[entry.id] = get(content, entry.agentPath);
    }
  }
  return { values };
};

/**
 * The report/aggregate read is shared by every keystroke of one visit, the
 * same way `agent-config-service.ts`'s `cachedRead` shares the agent report:
 * the promise is cached rather than its value, so callers arriving while the
 * read is in flight join it instead of starting another.
 */
interface CachedRead {
  key: string;
  data: Promise<SettingsSearchData>;
}

let cachedRead: CachedRead | null = null;

/** Discard the cached aggregate. Called from the same places the agent
 * report cache is cleared (visit end, explicit Refresh). */
export const clearSettingsSearchDataCache = (): void => {
  cachedRead = null;
};

/**
 * Fetch what the searchable-settings registry needs from an agent. The manager
 * settings are not here: they come from its configuration file.
 *
 * @param agentId Agent ID
 */
export const getSearchableSettingsData = (
  agentId: string,
  registry: SearchableSettingEntry[],
): Promise<SettingsSearchData> => {
  if (!agentId || typeof agentId !== 'string') {
    return Promise.reject(new Error('Invalid parameters'));
  }

  if (cachedRead?.key === agentId) {
    return cachedRead.data;
  }

  const data = fetchAgentData(agentId, registry);

  const read = { key: agentId, data };
  cachedRead = read;

  /* A failed read is not an answer, so it is not kept: the next attempt
  retries instead of inheriting the error for the rest of the visit. */
  data.catch(() => {
    if (cachedRead === read) {
      cachedRead = null;
    }
  });

  return data;
};
