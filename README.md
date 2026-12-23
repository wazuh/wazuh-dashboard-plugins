<p align="center">
    <img width="640px" src="https://wazuh.com/uploads/2022/05/Logo-blogpost.png"/>
</p>

[![Slack](https://img.shields.io/badge/slack-join-blue.svg)](https://wazuh.com/community/join-us-on-slack/)
[![Forum](https://img.shields.io/badge/chat-on%20forums-blue)](https://groups.google.com/forum/#!forum/wazuh)
[![Documentation](https://img.shields.io/badge/docs-view-green.svg)](https://documentation.wazuh.com)
[![Web](https://img.shields.io/badge/web-view-green.svg)](https://wazuh.com)
[![GH Pages](https://github.com/wazuh/wazuh-dashboard-plugins/actions/workflows/6_documentation_deploy-to-gh-pages.yml/badge.svg)](https://github.com/wazuh/wazuh-dashboard-plugins/actions/workflows/6_documentation_deploy-to-gh-pages.yml)

- [Welcome](#welcome)
- [Project resources](#project-resources)
- [Wazuh UI](#wazuh-ui)
- [Contribute](#contribute)
- [License](#license)
- [Copyright](#copyright)

<!--
[![Slack](https://img.shields.io/badge/slack-join-blue.svg)](https://wazuh.com/community/join-us-on-slack/)
[![Email](https://img.shields.io/badge/email-join-blue.svg)](https://groups.google.com/forum/#!forum/wazuh)
[![Documentation](https://img.shields.io/badge/docs-view-green.svg)](https://documentation.wazuh.com)
[![Documentation](https://img.shields.io/badge/web-view-green.svg)](https://wazuh.com)
-->

## Welcome

This repository contains a set of plugins for [Wazuh dashboard][dashboard].

Wazuh is a security detection, visibility, and compliance open source project. Wazuh helps
you to gain deeper security visibility into your infrastructure by monitoring hosts at an
operating system and application level.

You can learn more about it at [wazuh.com][web]

## Project resources

- [Project website][web]
- [Documentation][docs]
- [Installation guide][install]
- Need help? Join us on [Slack][slack]!
- [Contributing](CONTRIBUTING.md)
- [Styleguide](STYLEGUIDE.md)
- [Security](SECURITY.md)
  <!-- - [Contributing](CONTRIBUTING.md) -->
  <!-- - [Maintainer Responsibilities](MAINTAINERS.md) -->
  <!-- - [Release Management](RELEASING.md) -->
  <!-- - [Testing](TESTING.md) -->

## Wazuh UI

**Overview**

<p align="center">
    <img width="640px" src="screenshots/app.png"/>
</p>

**Security events**

<p align="center">
    <img width="640px" src="screenshots/app2.png"/>
</p>

**Integrity monitoring**

<p align="center">
    <img width="640px" src="screenshots/app3.png"/>
</p>

**Vulnerability detection**

<p align="center">
    <img width="640px" src="screenshots/app4.png"/>
</p>

**Regulatory compliance**

<p align="center">
    <img width="640px" src="screenshots/app5.png"/>
</p>

**Agents overview**

<p align="center">
    <img width="640px" src="screenshots/app6.png"/>
</p>

**Agent summary**

<p align="center">
    <img width="640px" src="screenshots/app7.png"/>
</p>

## Contribute

If you want to contribute to our project please don't hesitate to send a pull request.
Take a look at the [branches and tags][branches] page in our Wiki, and also to our
[contributing](CONTRIBUTING.md) guidelines.

## License

This project is licensed under the [GNU General Public License v2.0](LICENSE).

This program is free software; you can redistribute it and/or modify it under the terms
of the GNU General Public License as published by the Free Software Foundation; either
version 2 of the License, or (at your option) any later version.

## Copyright

- Copyright &copy; Wazuh, Inc.

### Polskie tłumaczenie

Polska wersja jest oparta na Wazuh 5.0.0. Zbuduj Dashboard i wtyczkę z gałęzi
`pl-PL-v5.0.0` w obu forkach: [Dashboard](https://github.com/mchuc/wazuh-dashboard/tree/pl-PL-v5.0.0)
i [wtyczki](https://github.com/mchuc/wazuh-dashboard-plugins/tree/pl-PL-v5.0.0).
W pliku `opensearch_dashboards.yml` ustaw `i18n.locale: "pl-PL"`.

Tłumaczenie: Marcin Chuć · [ORCID 0000-0002-8430-9763](https://orcid.org/0000-0002-8430-9763)

[dashboard]: https://github.com/wazuh/wazuh-dashboard
[web]: https://wazuh.com
[docs]: https://documentation.wazuh.com
[install]: https://documentation.wazuh.com/current/installation-guide/index.html
[slack]: https://join.slack.com/t/wazuh/shared_invite/zt-1lgu531ur-7M_k_ZQbpdo4QCn_pHee3w
[branches]: https://github.com/wazuh/wazuh-dashboard-plugins/wiki/About-our-branches-and-tags
[wiki]: https://github.com/wazuh/wazuh-dashboard-plugins/wiki
