/*
 * Wazuh app - Where the Embed CA switch of the token forms starts
 * Copyright (C) 2015-2022 Wazuh, Inc.
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * Find more information about this on the LICENSE file.
 */

import { getUiSettings } from '../../../kibana-services';

const EMBED_CA_SETTING = 'enrollment.embed_ca';

export interface EmbedCaSetting {
  /* Where the switch starts. */
  value: boolean;
  /* Forced through `uiSettings.overrides` in the configuration file, which
  locks the switch to `value`. */
  isOverridden: boolean;
}

/* Read from the UI settings rather than the app config in the store: the
override state only exists there, and the value saved from Advanced settings
reaches it without a reload. The fallback, the default of the setting, keeps the forms working against a
platform where the setting is not registered. */
export const getEmbedCaSetting = (): EmbedCaSetting => {
  const uiSettings = getUiSettings();
  return {
    value: uiSettings.get<boolean>(EMBED_CA_SETTING, true) === true,
    isOverridden: uiSettings.isOverridden(EMBED_CA_SETTING),
  };
};
