/** Software Bill of Materials (SBOM) of one agent: `GET <route>/{agentId}`. */
export const SBOM_AGENT_ROUTE = '/api/sbom/agents';

export const SBOM_FORMATS = ['json', 'xml'] as const;
export type SbomFormat = (typeof SBOM_FORMATS)[number];
export const SBOM_DEFAULT_FORMAT: SbomFormat = 'json';

/** CycloneDX specification versions the document can be written in. */
export const SBOM_SPEC_VERSIONS = ['1.4', '1.5', '1.6', '1.7'] as const;
export type SbomSpecVersion = (typeof SBOM_SPEC_VERSIONS)[number];
export const SBOM_DEFAULT_SPEC_VERSION: SbomSpecVersion = '1.6';

/**
 * Packages one document can hold. The document is built in memory, so an agent
 * over the limit gets an error, never a document with packages missing.
 */
export const SBOM_MAX_PACKAGES = 100000;
