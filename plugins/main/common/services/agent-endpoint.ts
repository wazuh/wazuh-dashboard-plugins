/*
 * Wazuh app - Agent manager endpoint: the single connection target the agent
 * connects to.
 *
 * Copyright (C) 2015-2022 Wazuh, Inc.
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * Find more information about this on the LICENSE file.
 */

/* The agent's `<manager>` block holds one `<endpoint>` carrying the whole
connection target -- `host[:port][/path]` -- instead of the separate
`<address>`/`<port>` elements it used before 5.0.0. The port and the path
prefix are optional: an agent given only a host connects exactly as one given
the defaults below.

The path prefix has to match the manager's own `<remote><https><global_prefix>`
for requests to route at all, which is why the wizard asks for it. */

/** Port the agent connects to when the endpoint omits one. */
export const AGENT_ENDPOINT_DEFAULT_PORT = '1517';

/** Path prefix the agent prepends when the endpoint omits one. */
export const AGENT_ENDPOINT_DEFAULT_PATH = '/wazuh-manager/';
