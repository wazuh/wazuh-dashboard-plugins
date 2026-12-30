# Health check

The health check provides a mechanism to add and run checks that are needed for the different modules of the application.

The details of the overall status or checks can be seen through the **Dashboard management > Health Check** app.

The plugins can register task to be checked. These uses the context of the internal user of the dashboard, so this means the tasks related to saved objects such as index patterns are only checked in the `Global` tenant.

## Lifecycle

This defines a service that is integrated with the core lifecycle of the application.

### Server

1. Setup the health check using the provided or default configuration.
2. The plugins register the tasks to run
3. If the health check is enabled and there are some enabled checks (configurable with the `healthcheck.checks_enabled` setting), this runs an initial check. If a **critical** check fails, the enabled checks are retried (configurable with the `healthcheck.max_retries` and `healthcheck.retries_delay` settings). A failed non-critical check is not retried; it runs again on the next scheduled check.
4. Once the health check pass, if this is enabled, this sets a scheduled task using the specified interval (configurable with the `healthcheck.interval` setting) to run and update the status of the enabled checks. This can be seen in the dashboard logs as:

```log
  server    log   [10:04:59.857] [info][healthcheck] Checks are ok
  server    log   [10:04:59.857] [info][healthcheck] Set scheduled checks each 900000ms
```

5. If some enabled and critical check fails in the initial check, this will avoid the application can correctly initialize until this is solved. In this case, the Wazuh dashboard server is not ready yet view should display information about the failing critical checks. No shipped Wazuh check is currently registered as critical (the task's `critical` field defaults to `false` and no task in `plugins/main/server/plugin.ts` sets it), so this blocking path is not exercised by any check today.

## Checks

The checks represents the unit to check and some could do some write actions such as creating index patterns.

### List

| Name                                          | Description                                                                                                                                                                                                                                                |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `saved-objects:index-patterns`                | Validate (create if possible) the existence of the compatible index patterns used by the different modules (events, findings, states, metrics, active responses, threat-intel enrichments, agent config, etc. — there is no "alerts" index pattern on 5.0) |
| `server-api:connection-compatibility`         | Validate the connection and compatibility with the server API hosts                                                                                                                                                                                        |
| `server-api:run-as`                           | Validate that the `run_as` setting is enabled in each host and is allowed to use by the configured user.                                                                                                                                                   |
| `integrations:default-notifications-channels` | Validate the existence of the default Notifications channels (provisioned by `wazuh-indexer-notifications`). It does not create any Alerting monitors. See [Notifications and Alerting](./notifications-alerting.md) for details.                          |
| `saved-objects:dashboards`                    | Provision saved visualizations and dashboards from the bundled NDJSON definitions so the UI can rely on saved-object references. See [Saved objects for dashboards and visualizations](./saved-objects-dashboards.md) for details.                         |
| `saved-objects:missing-fields`                | Warn about the visualizations and saved searches that use fields their index pattern does not have. See [Saved object fields](#saved-object-fields).                                                                                                       |
| `server-api:certificate-validity`             | Report the validity of the TLS certificates of every manager node: the listener certificate and the CA bundle served to agents. It does not block the dashboard start. See [Server Certificate Validity](#server-certificate-validity).                    |

### Index pattern fields

`saved-objects:index-patterns` creates missing index patterns. It does not refresh the fields of existing ones. After an indexer mapping change, refresh the fields in **Dashboard management** > **Dashboards Management** > **Index patterns** > _pattern_ > **Refresh field list**.

For example, `@timestamp` is `date_nanos` in the events, events-raw, findings and metrics templates. An index pattern created before that change keeps `date` until its fields are refreshed:

- It shows `@timestamp` with millisecond precision.
- **Discover** sorts `@timestamp` out of order when the pattern covers indices created both before and after the change.
- The Wazuh views sort correctly either way.

### Saved object fields

`saved-objects:missing-fields` reads every visualization and saved search and compares the fields they use with the field list of their index pattern. It reads the fields of the query (KQL and Lucene), the enabled filters, the aggregations, and the columns and sort of saved searches. A visualization built on a saved search is checked against the index pattern of that search.

It turns yellow and names each object, its index pattern and its missing fields. The message lists the first 20 objects; the exported data lists them all. It never blocks the start.

It skips:

- visualizations with no index pattern (TSVB, Vega, Timeline, Markdown);
- objects whose index pattern does not exist, since their panel already shows that error;
- index patterns with no stored field list yet;
- script clauses of custom filters.

At start and on schedule, it reads the saved objects of the global tenant, up to 10,000 objects (the default `index.max_result_window` of the indexer). Above that, it logs how many it skipped.

With multitenancy enabled, the check does not list the objects of custom or private tenants. The dashboard badge still marks their panels, in the tenant the user is in.

On dashboards, a **Missing fields** badge marks each panel whose object uses missing fields. Selecting it lists the fields and where the object uses them. The badge uses the same check, through `POST /indexer/saved-objects/missing-fields`, and reuses each result until the dashboard is opened or reloaded again.

### Notifications and Alerting

For details about the default notification channels the Wazuh indexer provisions (and Health Check validates) and the steps to finalize configuration, see [Notifications and Alerting](./notifications-alerting.md).

### Saved objects for dashboards and visualizations

For details about the task that provisions dashboard and visualization saved objects from the repository definitions, see [Saved objects for dashboards and visualizations](./saved-objects-dashboards.md).

### Indexer credentials rejected

When the indexer rejects the credentials the dashboard uses (for example after the password of that indexer user changed), the checks that read or write saved objects fail and their detail says that the indexer rejected the credentials of the dashboard (HTTP status 401). Update the password in the dashboard keystore and restart the dashboard. The checks pass on their next scheduled run. A 403 is not reported as rejected credentials: it is an authorization or block error (a missing permission or a blocked index), so the detail keeps the message of the indexer that names it.

### Server API rate limiting

When the server API answers `429 Too Many Requests`, the dashboard does not retry the request: the server API limits the requests of each client in a fixed window of one minute and does not send a `Retry-After` header. `server-api:connection-compatibility`, `server-api:run-as` and `server-api:certificate-validity` do not report an error. They log a `warning` that says that the server API is rate limiting the requests of the dashboard (status code 429) and turn yellow. The affected check runs again about a minute later, at most twice in a row, and then on the next scheduled run. The registry data of a rate limited API host, such as the `run_as` permission, is fetched again at most once per minute when the API hosts are read, so a rate limited start does not keep it unchecked until the dashboard restarts, and a known `run_as` state is kept while the requests are rate limited. Any other failure, such as an unreachable host or a `run_as` setting that is not enabled, keeps its own message.

`saved-objects:index-patterns` also runs again about a minute later, at most twice in a row, after any failure (for example the indexer not answering), and then on the next scheduled run. Its failure detail names the failing index patterns and says when the check runs again.

### Server certificate validity

The `server-api:certificate-validity` check reports the state of the TLS certificates of every Wazuh manager node: the certificate the agent listener serves and the CA bundle the manager publishes to agents. It reports the worst state it finds and names the affected nodes.

Plan the renewal before the certificates expire. Once the CA bundle expires, every verifying agent fails the TLS handshake, and agents refresh their trust over that same TLS, so they cannot repair an expired bundle from their side.

#### How it works

- **Source**: the check queries the Wazuh server API resource `GET /cluster/{node_id}/daemons/remoted/tls` for every node of the first server API host in `wazuh_core.hosts`. The API user needs the `cluster:read` permission on the node, the same one other cluster endpoints use.
- **What it evaluates**, per node:
  - the expiry of the listener certificate;
  - the expiry of each certificate in the CA bundle;
  - whether a CA in the bundle chains to the listener certificate. When none does, the manager answers `503` at `/cacerts` on that node and agents cannot refresh their trust;
  - whether the listener certificate validates against the bundle as its only trust store, dates and constraints included. The check quotes the reason the manager reports;
  - whether the manager can read the bundle file.
- **Freshness**: the manager reads the CA bundle and validates the chain on every request, so the next check reports a change to the bundle. The listener certificate is the one the manager loaded when `remoted` started, and it keeps serving it until `remoted` restarts.
- **Startup**: the check is not critical. A red result appears in the health check without holding the dashboard behind the not-ready screen, because the operator needs the dashboard to plan the renewal.

#### Results

| Condition                                                                   | Result |
| --------------------------------------------------------------------------- | ------ |
| Every certificate is valid beyond the warning threshold                     | green  |
| A certificate expires within the warning threshold (30 days by default)     | yellow |
| A certificate expires within the critical threshold (7 days by default)     | red    |
| A certificate has expired                                                   | red    |
| No CA in the bundle chains to the listener certificate                      | red    |
| The listener certificate does not validate against the bundle               | red    |
| The manager cannot read the bundle file                                     | yellow |
| A node cannot report its certificate state, or does not expose the resource | yellow |

The check reports an expired listener certificate on its own. An expired certificate chains to no CA, so the check leaves out the bundle problems that follow from it, and the one action is to replace the certificate.

The message lists one line per affected certificate and node, followed by one action per distinct problem, however many nodes share it. Each run logs its outcome at the level of its result: `info` for green, `warning` for yellow and `error` for red.

```
server    log   [17:12:03.576] [warning][healthcheck][server-api:certificate-validity] The server certificates require attention.

- The listener certificate CN=wazuh.manager.local,OU=Wazuh,O=Wazuh,L=California,C=US on node node01 expires in 19 day(s), on 2026-10-12T17:10:17Z.

Ensure the listener certificate is replaced and remoted restarted. The manager has served the one it loaded on 2026-09-22T17:10:31Z since then, so replacing the file alone does not clear this.
```

#### Thresholds

The thresholds are the `wazuh_core.healthCheckCertificateExpiryWarningDays` and `wazuh_core.healthCheckCertificateExpiryCriticalDays` [settings](#settings), set in `opensearch_dashboards.yml`:

```yml
wazuh_core.healthCheckCertificateExpiryWarningDays: 60
wazuh_core.healthCheckCertificateExpiryCriticalDays: 14
```

- The dashboard reads the settings when it starts, so a change takes effect after a restart.
- A value outside the allowed values stops the dashboard from starting, and the error names the setting:

```
 FATAL  ValidationError: [config validation of [wazuh_core].healthCheckCertificateExpiryWarningDays]: Value must be equal to or greater than [1].
```

- The dashboard also refuses to start with a critical threshold that is not lower than the warning one, because that pair would invert their meaning. The comparison includes the default values, so a critical threshold of 30 days or more set on its own fails as well:

```
 FATAL  ValidationError: [config validation of [wazuh_core]]: [healthCheckCertificateExpiryCriticalDays] (60) must be lower than [healthCheckCertificateExpiryWarningDays] (7)
```

#### Troubleshooting

- **The check still reports a certificate after you replace it**: the manager serves the listener certificate it loaded when `remoted` started, so replacing `remoted.pem` on disk has no effect until `remoted` restarts. The action line of the message states the date the manager loaded the current certificate.
- **No CA chains to the listener certificate**: the CA bundle does not contain the CA that issued the certificate the listener serves, so the manager refuses to serve the bundle to agents. Add the issuing CA to the bundle with `wazuh-manager-certs add`, or replace the listener certificate with one issued by a CA already in the bundle.
- **The manager cannot read the bundle**: if the manager read the file before, the reported certificates describe that last copy. If it never read it, the response carries no certificates. Verify that the file exists and that the manager can read it.
- **The server API is rate limiting the requests**: the check reports that the state could not be determined because of the rate limiting (status code 429) and runs again about a minute later. If only some nodes are rate limited, the message names them. See [Server API rate limiting](#server-api-rate-limiting).
- **The manager cannot list its nodes**: the check reports an undetermined state and logs the cause:

```
server    log   [16:51:55.364] [warning][healthcheck][server-api:certificate-validity] Could not list the manager nodes to check their certificates: Request failed with status code 500
```

### Execution results

The checks has the following properties as part of the execution:

- result: define the check result.

| Value  | Description                                                 |
| ------ | ----------------------------------------------------------- |
| gray   | Initial result value, check did not finish or disabled      |
| yellow | Some was wrong and some features could not work             |
| red    | Failure; a critical check with this result blocks the start |
| green  | Successful                                                  |

- status: define the status lifecycle of the check.

| Value       | Description         |
| ----------- | ------------------- |
| not_started | Check did not start |
| running     | Check is running    |
| finished    | Check finished      |

- time references (start and finish the execution).
- error: any error causes in the check.
- data: the return information of the check.
- metadata (enabled, critical).

### Overall result

This represents the summary of the results:

- `green`: all the enabled checks are `green`.
- `yellow`: there is at least a `yellow` check (no `red` checks).
- `red`: there is at least a `red` check.

## Configuration

### Settings

See [Configuration](../configuration.md#file) for the full list of `healthcheck.*` and
`wazuh_core.healthCheckCertificateExpiry*` settings, their defaults, and allowed values.

### Enabling checks

By default all the checks are enabled else the enabled checks are redefined through the `healthcheck.checks_enabled` setting.

The enabled checks can be seen in the application logs:

```log
server    log   [10:52:31.480] [info][healthcheck] Enabled checks [6]: [integrations:default-notifications-channels,server-api:connection-compatibility,server-api:run-as,server-api:certificate-validity,saved-objects:dashboards,saved-objects:index-patterns]
```

This setting can be a string or a list of strings. It **replaces** the default `.*` entirely
rather than adding to it, so setting it disables every check that does not match.

For example,

- Limit the enabled checks to only the index-patterns check (every other check is disabled):

```yml
healthcheck.checks_enabled: 'saved-objects:index-patterns'
```

- Limit the enabled checks to only the index-patterns and dashboards saved-objects checks:

```yml
healthcheck.checks_enabled:
  ['saved-objects:index-patterns', 'saved-objects:dashboards']
```

## Application

The health check data can be explored in the **Dashboard management > Health Check** app.

This displays information about the overall result and checks details. It allows to export the health check data to JSON to be shared for troubleshooting.

An introduction under the status says what the checks cover: the connection to the server API, the manager certificates, and the objects the dashboard creates in the indexer. They do not report the overall health of the manager or the indexer.

Each check shows a plain title and a one-line description, with its name below. When a check is yellow or red, its details flyout adds **What to check**. The header popover lists failing checks by title. The `main` plugin registers these texts in `public/utils/health-check-descriptions.ts`:

| Name                                          | Title                         |
| --------------------------------------------- | ----------------------------- |
| `integrations:default-notifications-channels` | Default notification channels |
| `saved-objects:dashboards`                    | Built-in dashboards           |
| `saved-objects:index-patterns`                | Index patterns                |
| `saved-objects:missing-fields`                | Fields of saved objects       |
| `server-api:certificate-validity`             | Manager certificates          |
| `server-api:connection-compatibility`         | Server API connection         |
| `server-api:run-as`                           | Server API run as             |

The **Wazuh dashboard is not ready yet** page and the exported JSON keep the check names.

Overview:

![health check application overview](./images/healthcheck-application-overview.png)

Check details:

![health check application check details](./images/healthcheck-application-check-details.png)

## Icon in the platform header

A pulse icon, colored based on the overall result, is present in the platform header to draw attention to a health check status that needs attention.

The icon is only displayed when the overall result is `yellow` or `red`. When the overall result is `green` (or `gray`), the icon is not rendered.

Hovering over the icon shows a tooltip with the overall status. Clicking it opens a popover listing the enabled checks whose result is `yellow` or `red`, each colored by its result and with a tooltip showing its error, followed by a link to the **Health Check** app for more details.

For example, when the status is `yellow`:

![health check warning header icon](./images/healthcheck-warning-header-icon.png)

## Wazuh dashboard is not ready yet

This page can include information about failing checks (critical or non-critical).

Any failed critical checks avoid the Wazuh dashboard can correctly work and these should be solved to continue, non-critical checks can be passed as warnings and some features could not work.

The checks data can be exported to JSON to be shared for troubleshooting.

## Troubleshooting

- Review related logs to the health check service in the backend side:

```
journalctl -u wazuh-dashboard | grep -i healthcheck
```

- Review related logs as errors/warnings to the health check service in the backend side:

```
journalctl -u wazuh-dashboard | grep -i healthcheck | grep -iE 'err|warn'
```

- Wazuh dashboard server is not ready yet page

It displays information about the failing checks (critical and non-critical).

The checks data can be exported to JSON to be shared for troubleshooting.

- Health Check application

The application provides information about check details and overall and allow to export the checks data to JSON for troubleshooting.
