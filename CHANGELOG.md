## [v5.0.1]

### Added

| Issue | Comment |
| ----- | ------- |

### Changed

| Issue                                                                 | Comment                                                                                                                                                                                                                                                                                                                                             |
| --------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [#9866](https://github.com/wazuh/wazuh-dashboard-plugins/issues/9866) | Simplified the agent enrollment wizard: one step is open at a time, and each step's advanced options are in a flyout. Enrollment tokens embed the CA by default (`enrollment.embed_ca`), and the server address starts with one from the manager certificate. Turning off **Remember address, port, and path prefix** now forgets the saved values. |
| [#9901](https://github.com/wazuh/wazuh-dashboard-plugins/issues/9901) | Simplified the Linux install commands of Deploy new agent: the DEB command installs from the package repository and then disables it, and the RPM command lets yum verify the package signature                                                                                                                                                     |

### Removed

| Issue | Comment |
| ----- | ------- |

### Fixed

| Issue                                                                 | Comment                                                                                                                                                                                                            |
| --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| [#9842](https://github.com/wazuh/wazuh-dashboard-plugins/issues/9842) | Fixed the Edit user flyout reporting success when the server API refused a change, aligned the Create user and Edit user password rule with the server API, and reported failed policy removals in the role flyout |
| [#9804](https://github.com/wazuh/wazuh-dashboard-plugins/issues/9804) | Fixed the title of the PDF from Generate report, now the name of the app instead of "Dashboard reports"                                                                                                            |
| [#9848](https://github.com/wazuh/wazuh-dashboard-plugins/issues/9848) | Fixed the report saved in Reporting by Generate report ignoring the search bar query of the module dashboards                                                                                                      |
| [#9859](https://github.com/wazuh/wazuh-dashboard-plugins/issues/9859) | Fixed the AI Assistant queries failing with HTTP 400 on OpenAI reasoning models such as the GPT-6 family                                                                                                           |
| [#9938](https://github.com/wazuh/wazuh-dashboard-plugins/issues/9938) | Fixed the Windows command of Deploy new agent for a package already on the endpoint, which failed with exit code 1619                                                                                              |

## Prior versions

- [v5.0.0](https://github.com/wazuh/wazuh-dashboard-plugins/blob/v5.0.0/CHANGELOG.md)
- [v4.14.12](https://github.com/wazuh/wazuh-dashboard-plugins/blob/v4.14.12/CHANGELOG.md)
- [v4.14.11](https://github.com/wazuh/wazuh-dashboard-plugins/blob/v4.14.11/CHANGELOG.md)
- [v4.14.10](https://github.com/wazuh/wazuh-dashboard-plugins/blob/v4.14.10/CHANGELOG.md)
- [v4.14.9](https://github.com/wazuh/wazuh-dashboard-plugins/blob/v4.14.9/CHANGELOG.md)
- [v4.14.8](https://github.com/wazuh/wazuh-dashboard-plugins/blob/v4.14.8/CHANGELOG.md)
- [v4.14.7](https://github.com/wazuh/wazuh-dashboard-plugins/blob/v4.14.7/CHANGELOG.md)
- [v4.14.6](https://github.com/wazuh/wazuh-dashboard-plugins/blob/v4.14.6/CHANGELOG.md)
- [v4.14.5](https://github.com/wazuh/wazuh-dashboard-plugins/blob/v4.14.5/CHANGELOG.md)
- [v4.14.4](https://github.com/wazuh/wazuh-dashboard-plugins/blob/v4.14.4/CHANGELOG.md)
- [v4.14.3](https://github.com/wazuh/wazuh-dashboard-plugins/blob/v4.14.3/CHANGELOG.md)
- [v4.14.2](https://github.com/wazuh/wazuh-dashboard-plugins/blob/v4.14.2/CHANGELOG.md)
- [v4.14.1](https://github.com/wazuh/wazuh-dashboard-plugins/blob/v4.14.1/CHANGELOG.md)
- [v4.14.0](https://github.com/wazuh/wazuh-dashboard-plugins/blob/v4.14.0/CHANGELOG.md)
