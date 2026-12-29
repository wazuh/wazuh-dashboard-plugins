# Software bill of materials (SBOM)

> Proof of concept.

Exports the packages installed on an endpoint as a [CycloneDX](https://cyclonedx.org/) document, in
JSON or XML, to use the inventory in vulnerability scanners, policy engines and compliance tools.

Each document describes one endpoint and always has all its packages: the export fails if it cannot
read them all.

## Download it from the UI

1. Go to **IT Hygiene** > **Software**.
2. Select an agent with **Explore agent**.
3. Click **Download SBOM** and choose the format.

The filters and the search of the table do not apply to the SBOM.

## Download it from a script

```
GET /api/sbom/agents/{agentId}
```

| Query parameter | Values                      | Default | Description                                                    |
| --------------- | --------------------------- | ------- | -------------------------------------------------------------- |
| `format`        | `json`, `xml`               | `json`  | Format of the document                                         |
| `specVersion`   | `1.4`, `1.5`, `1.6`, `1.7`  | `1.6`   | CycloneDX specification version                                |
| `cluster`       | Name of the manager cluster |         | Required only when several clusters have an agent with that id |

```bash
curl --fail --user "$USER:$PASSWORD" --output endpoint.cdx.json \
  "https://<DASHBOARD_ADDRESS>/api/sbom/agents/001?format=json"
```

The request needs a user of the indexer with read access to `wazuh-states-inventory-packages*`, and
basic authentication enabled in the dashboard. Use a read-only user for automation.

| Status | Meaning                                                          |
| ------ | ---------------------------------------------------------------- |
| `400`  | A parameter is not valid                                         |
| `401`  | The credentials are missing or not valid                         |
| `403`  | The user cannot read the package inventory                       |
| `404`  | The agent has no packages in the inventory                       |
| `409`  | Several clusters have an agent with that id: set `cluster`       |
| `422`  | The agent has more packages than one document can hold (100,000) |

## What the document has

- **Endpoint** (`metadata.component`): agent name, id, hostname and architecture.
- **Operating system**: a component that scanners read the distribution from.
- **Packages**: name, version, supplier, description, architecture, path and package URL (purl).

## Limitations

- **Licenses** are not in the inventory, so the document has none.
- **Dependencies** between packages are not in the inventory. The document leaves them out, which in
  CycloneDX means that they are unknown.
- **Package URLs** exist only for DEB, RPM, npm and Python packages. Windows programs, macOS
  applications and snaps are listed without one, and most scanners do not match them.
- **RPM packages** have no source package in the inventory. Scanners that match advisories by source
  package find fewer vulnerabilities than when they scan the endpoint.
- Windows updates and browser extensions are not included.
