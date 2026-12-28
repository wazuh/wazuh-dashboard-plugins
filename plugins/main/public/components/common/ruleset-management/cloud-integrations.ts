export interface CloudIntegration {
  /** Title of the integration in Ruleset management. */
  integration: string;
  /** Name of the service, or its short form, as the texts of its page call it. */
  service: string;
}

/**
 * Integration that processes the events of each cloud module, by application id. They are disabled
 * by default, and the events are discarded until they are enabled.
 */
export const CLOUD_INTEGRATIONS = {
  'amazon-web-services': { integration: 'aws', service: 'AWS' },
  'google-cloud': { integration: 'gcp', service: 'Google Cloud' },
  github: { integration: 'github', service: 'GitHub' },
  office365: { integration: 'o365', service: 'Office 365' },
  'microsoft-graph-api': { integration: 'azure', service: 'Microsoft Graph' },
} as const;
