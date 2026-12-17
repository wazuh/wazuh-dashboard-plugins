## [v5.0.1]

### Added

| Issue                                                                 | Comment                                                                                                                                                                    |
| --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|                                                                       | Support for Wazuh 5.0.1                                                                                                                                                    |
| [#9467](https://github.com/wazuh/wazuh-dashboard-plugins/issues/9467) | Added a Source IP filter to IT Hygiene Listeners with the Any network, Specific address and Local only options, and a Listening address scope chart                        |
| [#9351](https://github.com/wazuh/wazuh-dashboard-plugins/issues/9351) | Added a **When results update** section to the `Configuration Assessment` About flyout: how often agents scan, how to scan sooner and that reloading does not start a scan |
| [#9717](https://github.com/wazuh/wazuh-dashboard-plugins/pull/9717)   | Added on Server status what keeps each daemon from being ready, all the details each daemon reports and a link to its logs                                                 |

### Changed

| Issue                                                                 | Comment                                                                                 |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------------- |
| [#9594](https://github.com/wazuh/wazuh-dashboard-plugins/issues/9594) | Renamed the Dev Tools browser tab title from "Server API console" to "Server Dev Tools" |
| [#9473](https://github.com/wazuh/wazuh-dashboard-plugins/issues/9473) | The AI assistant explains common provider errors and links to the provider settings     |
| [#9606](https://github.com/wazuh/wazuh-dashboard-plugins/issues/9606) | Explained the `-` severity of CVEs under evaluation in Vulnerability Detection          |
| [#9474](https://github.com/wazuh/wazuh-dashboard-plugins/issues/9474) | Gave the AI assistant field policy readable labels and clarified history retention      |

### Fixed

| Issue                                                                 | Comment                                                                                                                                                                                                                                                                                                           |
| --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [#9595](https://github.com/wazuh/wazuh-dashboard-plugins/issues/9595) | Renamed "Endpoint" to "Path prefix" in the Server settings of the agent configuration                                                                                                                                                                                                                             |
| [#9804](https://github.com/wazuh/wazuh-dashboard-plugins/issues/9804) | Fixed the title of the PDF from Generate report, now the name of the app instead of "Dashboard reports"                                                                                                                                                                                                           |
| [#9806](https://github.com/wazuh/wazuh-dashboard-plugins/issues/9806) | Fixed the CTI registration error that blamed the CTI service when the indexer refused the request                                                                                                                                                                                                                 |
| [#9836](https://github.com/wazuh/wazuh-dashboard-plugins/issues/9836) | Fixed the integrations count of the Home **Ruleset management** card, **CTI Explorer** > **Detection content** and **CTI feed** > **Feed sync** counting disabled integrations and those in the draft and test spaces. The Home card also no longer counts the rules, decoders and KVDBs of disabled integrations |
| [#9842](https://github.com/wazuh/wazuh-dashboard-plugins/issues/9842) | Fixed the Edit user flyout reporting success when the server API refused a change, aligned the Create user and Edit user password rule with the server API, and reported failed policy removals in the role flyout                                                                                                |
| [#9872](https://github.com/wazuh/wazuh-dashboard-plugins/issues/9872) | Fixed the Case Management and File Integrity Monitoring documentation links that opened a missing page                                                                                                                                                                                                            |

## Prior versions

- [v4.14.8](https://github.com/wazuh/wazuh-dashboard-plugins/blob/v4.14.8/CHANGELOG.md)
- [v4.14.7](https://github.com/wazuh/wazuh-dashboard-plugins/blob/v4.14.7/CHANGELOG.md)
- [v4.14.6](https://github.com/wazuh/wazuh-dashboard-plugins/blob/v4.14.6/CHANGELOG.md)
- [v4.14.5](https://github.com/wazuh/wazuh-dashboard-plugins/blob/v4.14.5/CHANGELOG.md)
- [v4.14.4](https://github.com/wazuh/wazuh-dashboard-plugins/blob/v4.14.4/CHANGELOG.md)
- [v4.14.3](https://github.com/wazuh/wazuh-dashboard-plugins/blob/v4.14.3/CHANGELOG.md)
- [v4.14.2](https://github.com/wazuh/wazuh-dashboard-plugins/blob/v4.14.2/CHANGELOG.md)
- [v4.14.1](https://github.com/wazuh/wazuh-dashboard-plugins/blob/v4.14.1/CHANGELOG.md)
- [v4.14.0](https://github.com/wazuh/wazuh-dashboard-plugins/blob/v4.14.0/CHANGELOG.md)
- [v4.13.1](https://github.com/wazuh/wazuh-dashboard-plugins/blob/v4.13.1/CHANGELOG.md)
- [v4.13.0](https://github.com/wazuh/wazuh-dashboard-plugins/blob/v4.13.0/CHANGELOG.md)
