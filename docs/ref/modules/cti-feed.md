# CTI feed

## Overview

The **CTI feed** app gathers everything about the threat intelligence content that Wazuh Cyber
Threat Intelligence (CTI) delivers to the environment:

- The **subscription**: whether the environment is registered, the plan, and the registration
  flow.
- The **feed sync**: whether each feed is up to date, syncing, or failed, and how much content
  each feed has delivered.
- The **Update CTI content** action, which requests a sync now instead of waiting for the next
  automatic one.

Every installation receives the **Open feed**. Registering the environment with Wazuh Cyber
Threat Intelligence lets you manage it from the Wazuh Console and upgrade to the **Professional
feed**, which delivers new vulnerabilities, IOCs and rules faster.

## Accessing the CTI feed app

Open the menu and go to **Threat intelligence > CTI feed**.

The app is always available. `wazuh_check_updates.ctiRegistrationUiEnabled` in
`opensearch_dashboards.yml` only decides whether the bottom bar that invites users to register is
shown. The shipped configuration file sets it to `true`. To hide the bar, set it to `false` and
restart the dashboard. See [Configuration](../configuration.md).

## Subscription

The **Subscription** panel shows the registration state of the environment:

| State                   | Meaning                                                                                                                                                                                                                     | Action                      |
| :---------------------- | :-------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :-------------------------- |
| **Not registered**      | The environment receives the Open feed. The panel compares the Open and Professional feeds.                                                                                                                                 | **Register**                |
| **Activation pending**  | A registration started and waits for the activation in the Wazuh Console.                                                                                                                                                   | **View activation details** |
| **Registered**          | The environment is registered. The panel shows the plan, the environment and its subscription, and compares the plans.                                                                                                      | **Manage in Wazuh Console** |
| **Registration failed** | The registration could not be completed. The environment keeps receiving the Open feed.                                                                                                                                     | **View details**            |
| **Offline**             | No registration is known and Wazuh CTI cannot be reached from this environment, for example without Internet access, so the registration and the plan cannot be read. The feed content already in the indexer stays in use. | None                        |

A registered environment whose plan cannot be read because Wazuh CTI cannot be reached keeps
its registration: a note under the description says that the plan details cannot be shown right
now, and they come back once Wazuh CTI answers again. The panel waits up to 20 seconds for the
indexer to read the plan.

**Manage in Wazuh Console** opens the Deployments page of the console in a new tab. The other
actions open the registration dialog, which walks through the activation with a user code.
The bar at the bottom of the interface that invites users to register opens this app with the
registration dialog already open.

## Feed sync

The **Feed sync** panel summarizes the sync state of the feeds and lists each one:

- **Ruleset**: rules, decoders, integrations and KVDBs.
- **Indicators of compromise**: malicious domains, URLs, connections and file hashes.
- **Vulnerabilities**: CVE records used by vulnerability detection.

Each feed shows one of these states:

| State                | Meaning                                                                                                                                                                                                                          |
| :------------------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Up to date**       | The feed holds all the content the CTI service offers.                                                                                                                                                                           |
| **Update available** | The CTI service has new content that the next sync brings in.                                                                                                                                                                    |
| **Syncing**          | The indexer is downloading content. A progress bar shows how far it is.                                                                                                                                                          |
| **Retry pending**    | The content is downloaded, but steps of the last sync failed (`pending_sync_phases`): the ruleset's integrations, rules or detectors in Ruleset Management, or the load of the IOCs into the engine. The next sync retries them. |
| **Sync failed**      | The last sync failed. Detection keeps using the content already synced.                                                                                                                                                          |

After **Check for updates**, the summary says **Could not check Wazuh CTI for new content**
instead of **All feeds are up to date** when the indexer records no new check within 30
seconds: the indexer records only the checks that reach Wazuh CTI. The feeds keep the content
they already have.

When the scheduled synchronization is disabled in the indexer
(`plugins.content_manager.catalog.update_on_schedule: false`, as on offline installations), a
**Scheduled sync off** badge next to the panel title says so. Its tooltip explains that the feeds
get new content only when an update is requested. The
dashboard server reads the effective value of the setting, whether it comes from the indexer
configuration file or from the cluster settings API.

The state comes from the `.wazuh-cti-consumers` index of the Wazuh indexer. While a feed is
syncing, the panel refreshes itself every few seconds. While a plan change prepares the new
content (the feed restarts at offset 0 until its snapshot is live), the bar shows no percentage.

### What each feed delivered

Under each feed, a line counts the content it delivered to the environment. Content that users
create is not counted.

- **Ruleset**: rules, decoders, integrations and KVDBs, counted in the `standard` space of
  Ruleset Management, through the same Security Analytics endpoints the Home page uses.
- **Indicators of compromise**: the IOCs in the `wazuh-threatintel-enrichments*` indices.
- **Vulnerabilities**: the CVE records in the `.wazuh-threatintel-vulnerabilities*` indices.

Each count links to the page that lists that content: the Ruleset Management page on the
`standard` space, or the matching tab of the [CTI Explorer](cti-explorer.md) app.

A count shows **—** when it cannot be read, for example when the content is not synced yet or
the user lacks access to it. The counts refresh after a sync finishes, or on demand with the
refresh button of the **Feed sync** panel.
