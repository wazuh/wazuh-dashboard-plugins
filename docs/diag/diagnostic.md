# Diagnostic guide

## Errors

### The Wazuh dashboard service does not start

Before the dashboard starts, the service runs `resolve-credentials --prestart`, which resolves the
`kibanaserver` and `wazuh-internal-client` passwords into the keystore, imports the peer CAs and
checks the files it relies on. If a password, the indexer CA or the dashboard certificate is missing
or invalid, a peer CA (`indexer-ca.pem` or `manager-ca.pem`) is invalid, or a file is unsafe, the
service refuses to start and the journal names each problem:

```
resolve-credentials: MISSING WAZUH_MANAGER_WUI_PASSWORD (the manager's wazuh-internal-client account)
resolve-credentials:         set it in /etc/wazuh-dashboard/local.env, or install wazuh-manager on this host first
```

1. Read the journal:

```
journalctl -u wazuh-dashboard -n 50
```

2. Set the missing key in `/etc/wazuh-dashboard/local.env` (`WAZUH_INDEXER_KIBANASERVER_PASSWORD`
   or `WAZUH_MANAGER_WUI_PASSWORD`), or correct the value reported as `INVALID`. For an `INVALID`
   peer CA, replace it with that peer's `export/ca.pem`.
3. If the journal reports `MISSING /etc/wazuh-dashboard/certs/indexer-ca.pem`, install the indexer on
   this host first, or stage its CA as described in
   [Dashboard on a separate host](../ref/getting-started/installation.md#dashboard-on-a-separate-host).
4. If the journal reports `UNSAFE <path>`, fix the ownership and mode of that file or directory: it
   must be owned by root, not writable by another user, and not a symbolic link. A `local.env`
   that another user can read is still used, but the service prints a `warning: ... chmod 600`
   line; set mode `0600` on it.
5. Start the service again. If systemd reports that the start limit was hit, run
   `systemctl reset-failed wazuh-dashboard` first.

If the service does not start because a certificate file is missing, check that
`/etc/wazuh-dashboard/certs/` holds `dashboard.pem`, `dashboard-key.pem` and `indexer-ca.pem`.
Certificates are issued only on a fresh install; the installation output says why they could not be
issued. To issue them again, see
[Re-issuing the dashboard certificate](../ref/getting-started/credentials.md#re-issuing-the-dashboard-certificate).

If the journal shows
`EACCES: permission denied, open '/etc/wazuh-dashboard/certs/dashboard-key.pem'`, the service cannot
read the certificate files through its group. This happens with a pair copied into `certs/` after
the package was installed. Give them the expected group and mode and start the service again:

```bash
chown -R root:wazuh-dashboard /etc/wazuh-dashboard/certs
chmod 750 /etc/wazuh-dashboard/certs
chmod 640 /etc/wazuh-dashboard/certs/*.pem
```

See [Credentials](../ref/getting-started/credentials.md#when-the-dashboard-does-not-start).

### The server API is refused although the manager is running

The dashboard verifies the manager API certificate and host name. The connection is refused, and no
credentials are sent, when:

- `/etc/wazuh-dashboard/certs/manager-ca.pem` is missing. The journal shows
  `warning: MISSING /etc/wazuh-dashboard/certs/manager-ca.pem` at every start. Install the manager on
  this host and restart the dashboard, or stage the manager's `export/ca.pem` as `manager-ca.pem`.
- `manager-ca.pem` is not the CA that issued the manager's API certificate (`apid.pem`).
- `wazuh_core.hosts.default.url` is a name or an address that is not in the subject alternative
  names of `apid.pem`. Use a name it contains, or re-issue `apid.pem` on the manager.

To check the certificate from the dashboard host, replace `<MANAGER_ADDRESS>` with the host part of
`wazuh_core.hosts.default.url`:

```bash
openssl s_client -connect <MANAGER_ADDRESS>:55000 -CAfile /etc/wazuh-dashboard/certs/manager-ca.pem \
  -verify_hostname <MANAGER_ADDRESS> < /dev/null 2>/dev/null | grep 'Verify return code'
```

When `<MANAGER_ADDRESS>` is an IP address, use `-verify_ip <MANAGER_ADDRESS>` instead of
`-verify_hostname`.

`Verify return code: 0 (ok)` means the dashboard can verify the manager API.

### The dashboard is unreachable from other hosts

The package opens no port. On RHEL and other distributions where `firewalld` runs by default, open
port `443`:

```bash
firewall-cmd --permanent --add-port=443/tcp && firewall-cmd --reload
```

### Authentication errors (401) with the indexer or the server API

The start check validates that the passwords are present and well formed, not that they are
correct. A password that is present but wrong fails at runtime with a `401`. This happens when the
password of `kibanaserver` or `wazuh-internal-client` changed after the dashboard stored it in its keystore:
editing `local.env` afterwards has no effect, because the keystore entry takes
precedence. A peer on the same host that was reinstalled, or that published a new password, is
picked up at the next start of the dashboard.

Update the keystore entry (`opensearch.password` or `wazuh_core.hosts.default.password`) and restart
the dashboard, as described in [Rotation](../ref/getting-started/credentials.md#rotation).

### Filter could not be created because no server API is selected. Make sure a server API is available and choose one in the selector.

This means the filter related to the selected server API (`wazuh.cluster.name`) can not be created due to the required information is not available because this could not be obtained in some dashboard or inventory view. The required data to create the filter is stored in the `clusterInfo` cookie in the client browser.

The cookie is set when getting the cluster information after the server API is selected through the selector or automatically when enters to some apps of Wazuh dashboard if possible.

1. Verify a server API is selected in the selector of the dashboard header.
2. Ensure the server API is online and reachable (use `ping` or `cURL` to test connectivity).
3. Check the server API configuration in `wazuh_core.hosts` in `opensearch_dashboards.yml` (URL, user, port, credentials).
4. Confirm the `clusterInfo` cookie is set in the browser.

### Index pattern \[id: index_pattern_id\] not found.

This means the expected index pattern used as data source for a view or panel could not be found.

This is usually caused because the expected index pattern does not exist. Go to **Dashboard management > Dashboards Management** to create the expected index pattern if there are matching indices else it could indicate the data collection is disabled or there is a problem.

In some cases, it searches by index pattern ID, and in others, this could be the ID or title. This requirement is specified in the error depending on the view or panel.

1. Check if the specified index pattern exists in **Dashboard management > Dashboards Management > Index patterns**.
2. If missing, create the index pattern if matching indices are available.
3. If no matching indices exist:

- Verify data collection is enabled.
- Check server and indexer logs for data collection/ingestion issues.

### The server API is not available. Check the connection, ensure the server master node is running, and verify the API host configuration.

This means the dashboard can not connect with the server API host. The Home page shows the same problem as _The server API [`<host ID>`] is not available_ followed by the cause, for example _Could not resolve hostname [...]_: it appears when the host name of a stopped server no longer resolves (for example a stopped container).

This could be caused by:

- Server API host is not reachable from the Wazuh dashboard host.
  - Network problem (e.g. temporary issue, firewall).
- Server API is down/stopped.
- Wrong server API host configuration (URL, port or credentials)

1. Ensure the server API is running

```
systemctl status wazuh-manager
```

2. Ensure the server API host is reachable from the Wazuh dashboard host.

Use the `ping` command or `cURL` to try the communication using the configuration for the server API host in the Wazuh dashboard.

3. Review the server API host configuration in `wazuh_core.hosts` in `opensearch_dashboards.yml` (URL, port and credentials)

### No server API selected. Please choose one from the server API selector.

This means the server API host is not selected.

The selection of the server API host is set in the `currentApi` cookie in the browser. If this is not set or has a falsy value, the error is displayed.

This can be caused because the server API host is not selected or this could be set when entering to some apps in Wazuh dashboard.

1. Select a server API host in the dashboard header.
2. Ensure the server API is online and reachable.
3. Verify the server API configuration in `wazuh_core.hosts` in `opensearch_dashboards.yml` (URL, port, credentials).
4. Confirm the `currentApi` cookie is set in the browser.
