# Configuration

This section describes all the settings that adds Wazuh dashboard.

## File

The following settings can be defined in the configuration file `opensearch_dashboards.yml`:

| Setting                                                    | Description                                                                                                                                                                                 | Default value                 | Allowed values                                                      |
| ---------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------- | ------------------------------------------------------------------- |
| `wazuh_core.hosts`                                         | Define the Wazuh server hosts                                                                                                                                                               | -                             | Hosts (see [Define Wazuh server hosts](#define-wazuh-server-hosts)) |
| `healthcheck.enabled`                                      | define if the health check is enabled or not                                                                                                                                                | true                          | true, false                                                         |
| `healthcheck.checks_enabled`                               | define the checks that are enabled. This is a regular expression or a list of regular expressions (NodeJS compatibles)                                                                      | `.*`                          | string or list of strings                                           |
| `healthcheck.interval`                                     | define the interval to run the health check after the initial check                                                                                                                         | 15m                           | 5m to 24h                                                           |
| `healthcheck.retries_delay`                                | define the wait time after a failed overall health check                                                                                                                                    | 2.5s                          | 0 to 1m                                                             |
| `healthcheck.max_retries`                                  | define the maximum count of retries of the overall health check that can be executed                                                                                                        | 5                             | integer, minimum 1                                                  |
| `healthcheck.server_not_ready_troubleshooting_link`        | define the troubleshooting link in the not-ready server                                                                                                                                     | URL to Wazuh docs             | a valid URL                                                         |
| `wazuh_core.healthCheckCertificateExpiryWarningDays`       | days before a server certificate expires at which the certificate validity health check reports yellow. A value outside the allowed values stops the dashboard from starting                | 30                            | integer, minimum 1                                                  |
| `wazuh_core.healthCheckCertificateExpiryCriticalDays`      | days before a server certificate expires at which the certificate validity health check reports red. A value outside the allowed values stops the dashboard from starting                   | 7                             | integer, minimum 1, lower than the warning days                     |
| `wazuh.disabledSettings`                                   | Define which indexer settings are hidden from the UI                                                                                                                                        | `[]`                          | list of: `index-raw-events`                                         |
| `wazuh.blockCrossSiteLoads`                                | Send `Cross-Origin-Resource-Policy: same-origin` and refuse requests from other origins but links. See [Response headers](#response-headers)                                                | `true`                        | true, false                                                         |
| `opensearch_security_analytics.disabledSettings`           | Define which Ruleset Management settings are hidden from the UI                                                                                                                             | `[]`                          | list of: `index-discarded-events`, `index-unclassified-events`      |
| `wazuh_check_updates.ctiRegistrationUiEnabled`             | Show the bottom bar that invites users to register for CTI while the environment is not registered. The CTI feed app is always registered. The shipped configuration file sets it to `true` | `false`                       | true, false                                                         |
| `wazuh_check_updates.ctiRegistrationStatusPollIntervalSec` | How often the UI polls the Wazuh Console registration status, in seconds                                                                                                                    | `30`                          | integer                                                             |
| `wazuh_check_updates.ctiApiUrl`                            | Base URL of the CTI API. Not set in the shipped configuration file; override only to target another CTI environment                                                                         | `https://api.cloud.wazuh.com` | a valid `http`/`https` URL                                          |

The AI Assistant has its own set of `wazuh_ai_assistant.*` settings (`enabled`, `encryptionKey`,
`settingsReadOnly`, `outOfCreditsMessage`) — see
[AI Assistant Configuration](modules/ai-assistant/configuration.md#dashboard-configuration-keys).

## Define Wazuh server hosts

The Wazuh server hosts are defined in the configuration file through the `wazuh_core.hosts` setting.

> NOTE: It is required to specify at least one host.

A host has the following properties:

| Property | Description                                                                       | Required                                                                                                              | Default value | Allowed values                     |
| -------- | --------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------- | ------------- | ---------------------------------- |
| url      | Define the URL address                                                            | Yes                                                                                                                   | -             | any valid URL string               |
| port     | Define the port                                                                   | Yes                                                                                                                   | -             | any integer between 1-65535        |
| username | Define the username                                                               | Yes                                                                                                                   | -             | any string between 4-64 characters |
| password | Define the password (see [Passwords in the keystore](#passwords-in-the-keystore)) | Yes, in the keystore (recommended) or in the file; the package resolves the `default` host password into the keystore | -             | any string up to 64 characters     |
| run_as   | Define if the user context is used to retrieve the permissions                    | No                                                                                                                    | true          | true, false                        |
| key      | Path to the SSL/TLS client private key file                                       | No                                                                                                                    | -             | absolute or relative file path     |
| cert     | Path to the SSL/TLS client certificate file                                       | No                                                                                                                    | -             | absolute or relative file path     |
| ca       | Path to the CA certificate file for server verification                           | No                                                                                                                    | -             | absolute or relative file path     |

This is an example of a single-host configuration (default installation). The password of the `default` host is not in the file: the package stores it in the keystore (see [Passwords in the keystore](#passwords-in-the-keystore)):

```yml
wazuh_core.hosts:
  default:
    url: https://localhost
    port: 55000
    username: wazuh-internal-client
    run_as: true
```

For environments with multiple managers, define one entry per host. This is used only when [Cross-Cluster Search](https://docs.opensearch.org/latest/search-plugins/cross-cluster-search/) is configured; otherwise only the first entry is used. Store the password of each host other than `default` in the keystore (see [Passwords in the keystore](#passwords-in-the-keystore)):

```yml
wazuh_core.hosts:
  default:
    url: https://localhost
    port: 55000
    username: wazuh-internal-client
    run_as: true
  another_host:
    url: https://another_host_dns
    port: 55000
    username: wazuh-internal-client
    run_as: true
    key: '/etc/wazuh-dashboard/certs/dashboard-another-host.key'
    cert: '/etc/wazuh-dashboard/certs/dashboard-another-host.crt'
    ca: '/etc/wazuh-dashboard/certs/another-host-ca.pem'
```

The `default` host is verified with `/etc/wazuh-dashboard/certs/manager-ca.pem`, which the package
imports or you stage (see [Peer certificate authorities](getting-started/credentials.md#peer-certificate-authorities)).
Every other manager has its own CA: copy its `/etc/wazuh-manager/export/ca.pem` to the dashboard
host as a separate file, owned by `root:wazuh-dashboard` with mode `0640`, and name it in that
host's `ca`.

### Passwords in the keystore

The OpenSearch Dashboards keystore (`/etc/wazuh-dashboard/opensearch_dashboards.keystore`) is merged
over `opensearch_dashboards.yml` when the dashboard starts, so a host password can be stored there as
`wazuh_core.hosts.<HOST_ID>.password` instead of in plain text in the file.

The packages manage the entries of the `default` host and of the indexer connection:

| Keystore entry                               | Resolved from                         |
| -------------------------------------------- | ------------------------------------- |
| `wazuh_core.hosts.default.password`          | `WAZUH_MANAGER_WUI_PASSWORD`          |
| `opensearch.username`, `opensearch.password` | `WAZUH_INDEXER_KIBANASERVER_PASSWORD` |

They are read from the environment, `/etc/wazuh-dashboard/local.env` or the peers'
`export/credentials.env`, at installation and before every start, and the dashboard refuses to start while one of them is missing. A password already in the
keystore is replaced only by a different one that a peer on the same host published after the keystore was
written. A value set in `opensearch_dashboards.yml` counts as resolved and is never overridden. See
[Credentials](getting-started/credentials.md).

For any other host, add the entry yourself as root, then restart the dashboard. Replace `<HOST_ID>`
with the host identifier, and type the password when prompted:

```bash
sudo /usr/share/wazuh-dashboard/bin/opensearch-dashboards-keystore \
  add wazuh_core.hosts.<HOST_ID>.password --allow-root
sudo systemctl restart wazuh-dashboard
```

The keystore is owned by root and read by the service through its group. The restart sets it back
to `root:wazuh-dashboard 0640` before the dashboard starts.

## Session cookies

The Wazuh dashboard sets two groups of session cookies:

- `security_authentication` — the platform session, set by the security plugin.
- `wz-token`, `wz-user`, `wz-api` — the Wazuh server API session, set by the `wazuh` plugin.

All of them are `HttpOnly`, and all of them get the `Secure` flag when the dashboard serves HTTPS. The flag is derived from the protocol the server listens on, so no setting is needed. Set `opensearch_security.cookie.secure` explicitly only when a reverse proxy terminates TLS in front of the dashboard: there the dashboard itself speaks plain HTTP and cannot detect that the browser connection is encrypted. That setting applies to both groups of cookies — the Wazuh server API cookies read the same value, so one setting keeps them consistent.

`security_authentication` gets `SameSite=Lax`, so the browser sends it on requests started by another site only for top-level navigations, such as following a link. The exception is SAML: when `opensearch_security.auth.type` includes `saml`, the cookie has no `SameSite` attribute, because the identity provider returns to the dashboard with a cross-site POST, which does not carry a `Lax` cookie. Set `opensearch_security.cookie.isSameSite` to `Strict`, `Lax` or `None` to choose the value, or to `false` for no attribute, for example when another login flow returns through a cross-site POST. `None` also needs the `Secure` flag. That setting applies to the platform cookie only: the `wz-token`, `wz-user` and `wz-api` cookies have no `SameSite` attribute. In every case, cross-site request forgery is blocked by the mandatory `osd-xsrf` header on every state-changing request, combined with `server.cors` being disabled. Enabling `server.cors` or adding routes to `server.xsrf.allowlist` weakens that protection.

### Response headers

The dashboard sends `X-Frame-Options: sameorigin`, `X-Content-Type-Options: nosniff` and `Cross-Origin-Opener-Policy: same-origin` on every response, and `Strict-Transport-Security: max-age=31536000` when it serves HTTPS. `Cross-Origin-Opener-Policy` keeps a page on another origin from holding a window reference to the dashboard tab, whether that page opened the dashboard or the dashboard opened it, so the page cannot navigate the tab. A deployment behind a TLS-terminating proxy must send `Strict-Transport-Security` from the proxy instead.

Every response also carries `Cross-Origin-Resource-Policy: same-origin`, and the dashboard refuses with 403, before authentication, every request a page of another origin sends, sibling hosts included, except top-level navigations: `<img>`, `<script>`, `<link rel="prefetch">`, `fetch()` (CORS too), iframes, `<object>`, `<embed>`. The browser marks them with `Sec-Fetch-Site: same-site` or `cross-site`, and a `Sec-Fetch-Mode` other than `navigate` or a `Sec-Fetch-Dest` other than `document`. Otherwise a page on a sibling host, which counts as the same site and so gets the session cookie even with `SameSite=Lax`, could tell from the result of such a request, or from how long it takes, whether the user is logged in and roughly which role they have. The header alone hides the result but not the timing, because the server still authenticates the request and runs the route.

These requests still work:

- links, bookmarks and redirects from other sites, and the single sign-on callbacks (SAML POST, OpenID), which are top-level navigations;
- clients that send no `Sec-Fetch-*` headers: `curl`, API scripts, load-balancer health checks.

`server.customResponseHeaders` cannot override these headers, because the dashboard adds them after it. To turn both measures off, for example when another site must show dashboard images or call the dashboard with `server.cors` enabled, set `wazuh.blockCrossSiteLoads: false`.

## Session timeout

A dashboard session ends after a period without user activity, the session inactivity timeout. An administrator sets it from the web interface, with no file changes and no restart.

### Set the timeout from the web interface

1. Go to **Indexer management > Users and data access > Authentication**. With multiple data sources, select the local cluster: the panel is not shown for other data sources.
2. In the **Session** panel, enter the timeout in **Inactivity timeout (minutes)**: a whole number from `1` to `1440` (24 hours).
3. Click **Save**.

**Use the default** removes the value set from this page. The help text under the field states whether the timeout in use is the default or was set from this page.

The value is stored in the security configuration of the indexer. It applies to every tenant, whether multi-tenancy is enabled or not, and it persists across dashboard and indexer restarts.

### Which value applies

1. The value set from the web interface, if there is one.
2. Otherwise `opensearch_security.session.ttl` in `opensearch_dashboards.yml`, in milliseconds.
3. Otherwise 15 minutes (`900000`).

`opensearch_security.session.ttl` is therefore the default timeout, and it still requires a restart of the dashboard to change.

### When a change takes effect

- The dashboard node that saves the change applies it at once. The other dashboard nodes read the value from the indexer every 30 seconds.
- With keepalive on, sessions that are already open get the new timeout on the user's next action, except the sessions described in [Sessions with a token expiry](#sessions-with-a-token-expiry). Requests that the web interface sends on its own, such as periodic refreshes, do not count as activity, so an unattended tab does not keep its session open.
- When a session has expired, the next request takes the user to the login page.

### Keepalive

- With `opensearch_security.session.keepalive: true` (the default), each user action renews the session, so the timeout counts from the last activity.
- With `opensearch_security.session.keepalive: false`, the session ends when the timeout runs out after the login, whatever the user does, and sessions that are already open keep the expiry they had. The **Session** panel shows a note in this case.

### Sessions with a token expiry

The timeout applies as described to basic authentication and proxy authentication. Sessions based on a token with its own expiry work differently:

- **SAML**: the session ends at the expiry of the token the indexer issues at login. That expiry is the identity provider's `SessionNotOnOrAfter`, or `jwt.expiry` in the SAML settings of the indexer, or 60 minutes after login. The timeout is not used, and user activity does not extend the session.
- **OpenID Connect**: the session also ends when the ID token expires and cannot be renewed, that is, when the identity provider sends no refresh token or `opensearch_security.openid.refresh_tokens` is `false`.
- **JWT**: the session ends at the timeout or at the token's `exp`, whichever comes first.

### Permissions

- Changing the timeout requires a role listed in `plugins.security.restapi.roles_enabled` in the indexer `opensearch.yml`. The shipped list is `all_access` and `security_rest_api_access`.
- The `restapi:admin/tenants` permission on its own is not enough.
- Requests signed with the indexer admin TLS certificate also pass this check.
- Without a role in `roles_enabled`, the **Users and data access** application is hidden. With multiple data sources enabled, it is shown, but its pages report that access is denied.
- `plugins.security.restapi.endpoints_disabled.<role>.TENANTS` with `PUT` refuses the change when every role of the user disables it, or for everyone with `endpoints_disabled.global`. The **Session** panel is still shown, and **Save** fails with `403`.
- Applying the timeout to sessions needs no permission from the users: the dashboard reads the value with its own server account.

### Indexer API and configuration file

The value is the `session_ttl` field, in milliseconds (`60000` to `86400000`), of the dashboard section of the indexer security configuration (`config.dynamic.kibana`).

Set it with the indexer API, as a user with the permissions above:

```console
PUT /_plugins/_security/api/tenancy/config
{ "session_ttl": 1800000 }
```

Send `{ "session_ttl": null }` to remove it, so that `opensearch_security.session.ttl` applies again. `GET /_plugins/_security/dashboardsinfo` returns the field when it is set.

It can also be set in the indexer security configuration file, `/etc/wazuh-indexer/wazuh-indexer-security/config.yml`, which has a commented `#session_ttl` example in its `kibana` section:

```yaml
config:
  dynamic:
    kibana:
      session_ttl: 1800000
```

A change in this file applies after the security configuration is loaded with `/usr/share/wazuh-indexer/bin/indexer-security-init.sh` or with `/usr/share/wazuh-indexer/plugins/wazuh-indexer-security/tools/securityadmin.sh -cd`.

The indexer does not check the range of a value set in this file. The dashboard ignores a value outside `60000` to `86400000`, logs `Ignoring the session inactivity timeout of the dynamic configuration: ...`, and applies `opensearch_security.session.ttl`.

> **Warning**: a full load of the security configuration files (`indexer-security-init.sh` or `securityadmin.sh -cd`) replaces the value set from the web interface with the one in `config.yml`, and removes it when `config.yml` does not set it. This applies to every setting changed from the web interface.

### Record of changes

The dashboard log (`journalctl -u wazuh-dashboard`) records every attempt to change the timeout with the user name, the previous and new values, and the result:

```text
Session inactivity timeout change by user [admin]: success, from 900000 ms to 1800000 ms
Session inactivity timeout change by user [bob]: failure (403 No permission to access REST API: ...), the timeout stays at 900000 ms
```

### Logout and session expiry records

The dashboard log also records the end of every session, with the user name and the source address, in `info` lines of the `[plugins][securityDashboards]` context. It writes the user name only, never the cookie or the credentials:

```text
Logout succeeded for user [admin] from [192.168.1.10]
Session expired at 2026-12-03T15:30:00.000Z for user [admin] from [192.168.1.10]
```

- **Logout**: written by the logout of every authentication type (basic, OpenID Connect, SAML, JWT and proxy), when the session is still valid.
- **Expiry**: written when a request arrives with a session that has expired, whatever the cause: the inactivity timeout, the timeout after login with keepalive off, or the token expiry of SAML and JWT sessions. A basic or JWT logout with an expired session writes this record instead of the logout record. Anonymous sessions write none.
- Each record also carries structured fields, shown in the JSON log output: `event.action` (`logout` or `session-expired`), `event.outcome`, `user.name` and `source.address`. Expiry records add `event.end` and `session.auth_type`.

Limitations:

- The dashboard keeps no server-side session state, so it sees an expiry only when the browser sends its next request. A browser that is closed before then writes no expiry record, and the time in the message is when the session expired, not when the record was written.
- The source address is the address the dashboard receives the request from. Behind a reverse proxy, it is the proxy's address: `X-Forwarded-For` is not used.
- Each dashboard node removes duplicates of the same expiry in memory, so several nodes, or a node that restarts, can record one expiry more than once.
- An OpenID Connect session that ends because its ID token cannot be renewed writes no expiry record.

### Compatibility

The dashboard and the indexer must both support the setting. With an indexer that does not, saving shows "The indexer does not support the session inactivity timeout setting. Update the indexer and try again." and the timeout does not change.

## SSL/TLS client certificate configuration

When the Wazuh server API is configured to require client certificate authentication (via `use_ca: True` in the server `api.yaml`), the dashboard must present a valid client certificate on each connection. The `key`, `cert`, and `ca` fields on each host entry control this behavior.

### How it works

The dashboard reads the certificate files from disk when establishing the first connection to each API host and caches the resulting HTTPS agent for the lifetime of the server process. The agent is configured as follows:

- When `key` and `cert` are both provided: the dashboard presents a client certificate during the TLS handshake.
- When `ca` is provided: the dashboard loads the CA and sets `rejectUnauthorized: true`, meaning the server certificate is validated against the CA. Without `ca`, the connection proceeds without server certificate validation (`rejectUnauthorized: false`).
- `key` and `cert` must always be provided together. Providing only one of them results in an error at connection time.

The `verify_ca` field exposed in the **Server API** management table is derived automatically from the presence of the `ca` path in the host configuration. It is not a configurable field.

> **Cache note:** The HTTPS agent is created once per host and cached in memory. If certificate files are replaced on disk, the Wazuh dashboard process must be restarted for the new files to take effect.

### Certificate path resolution

Certificate paths are resolved as follows:

- **Absolute paths** (recommended): used as-is.
- **Relative paths**: resolved relative to the OpenSearch Dashboards configuration directory (the directory containing `opensearch_dashboards.yml`).

### Error handling

The dashboard surfaces certificate errors at connection time rather than at startup. If a certificate file is missing or unreadable, the API health check for that host will fail with a descriptive error. The following conditions produce errors:

| Condition                                         | Behavior                                           |
| ------------------------------------------------- | -------------------------------------------------- |
| `key` provided but `cert` missing (or vice versa) | Error: incomplete client certificate configuration |
| `key` or `cert` file not found on disk            | Error: certificate file not found                  |
| `ca` file not found on disk                       | Error: CA certificate file not found               |
| File exists but process lacks read permission     | Error: `EACCES: permission denied`                 |
| Server hostname not in certificate SAN            | Error: `ERR_TLS_CERT_ALTNAME_INVALID`              |

### Configuration example

The following example configures a host with full client certificate authentication and server certificate verification. Its password goes in the keystore as `wazuh_core.hosts.production.password` (see [Passwords in the keystore](#passwords-in-the-keystore)):

```yml
wazuh_core.hosts:
  production:
    url: 'https://wazuh.example.com'
    port: 55000
    username: wazuh-internal-client
    run_as: false
    key: '/etc/wazuh-dashboard/certs/dashboard-client.key'
    cert: '/etc/wazuh-dashboard/certs/dashboard-client.crt'
    ca: '/etc/wazuh-dashboard/certs/manager-ca.pem'
```

For a host that connects without client certificates (server certificate validation is skipped):

```yml
wazuh_core.hosts:
  default:
    url: 'https://localhost'
    port: 55000
    username: wazuh-internal-client
    run_as: false
```

## Tenant configuration

Wazuh dashboard adds the following settings that can be configured in tenant level from **Dashboard management > Dashboards Management > Advanced settings**:

| Setting               | Description                                                                                                                                                  | Default value | Allowed values                |
| --------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------- | ----------------------------- |
| enrollment.dns        | Define the Wazuh server DNS for the guide to deploy agents                                                                                                   | ''            | any valid DNS or IP           |
| enrollment.port       | Port of the Wazuh registration server for agent enrollment. Empty uses the agent default (1517)                                                              | ''            | any valid port number         |
| enrollment.path       | Path prefix the agent prepends to every request to the Wazuh server; must match the server's global prefix. Empty uses the agent default (`/wazuh-manager/`) | ''            | any valid path prefix         |
| enrollment.embed_ca   | Where the **Embed CA** switch starts when an enrollment token is created. Forced through `uiSettings.overrides`, it also locks the switch                    | false         | true, false                   |
| reports.csv.maxRows   | Define the maximum rows to exports in some tables                                                                                                            | 10000         | any number starting from 0    |
| timeout               | Define the timeout for some requests done from UI                                                                                                            | 20000         | any number starting from 1500 |
| check_updates.enabled | Define if the updates check is enabled                                                                                                                       | false         | true, false                   |
