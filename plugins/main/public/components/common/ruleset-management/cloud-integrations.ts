export interface CloudIntegration {
  /** Title of the integration in Ruleset management. */
  integration: string;
  /** Name of the service, or its short form, as the texts of its page call it. */
  service: string;
  /**
   * Start of the titles of the integrations whose findings the page shows, when there are more than
   * the main one.
   */
  titlePrefix?: string;
}

/**
 * Integration that processes the events of each cloud security module, by application id. They are
 * disabled by default, and the events are discarded unless another integration processes them.
 */
export const CLOUD_INTEGRATIONS = {
  'amazon-web-services': {
    integration: 'aws',
    service: 'AWS',
    titlePrefix: 'aws',
  },
  docker: { integration: 'docker', service: 'Docker' },
  'google-cloud': { integration: 'gcp', service: 'Google Cloud' },
  github: { integration: 'github', service: 'GitHub' },
  office365: { integration: 'o365', service: 'Office 365' },
  'microsoft-graph-api': { integration: 'azure', service: 'Microsoft Graph' },
} as const;
