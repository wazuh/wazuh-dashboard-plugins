import React from 'react';
import { EuiLink } from '@elastic/eui';
import { i18n } from '@osd/i18n';
import useObservable from 'react-use/lib/useObservable';
import { getCore } from '../../../kibana-services';

/**
 * App id of Ruleset management > Overview (integrations), owned by the Ruleset management
 * dashboards plugin. Kept as a literal: a cross-plugin value import does not resolve in this
 * plugin's build.
 */
const RULESET_MANAGEMENT_APP_ID = 'sa-integrations';

const NO_APPLICATIONS: ReadonlyMap<string, unknown> = new Map();

interface RulesetManagementApplication {
  getUrlForApp: (appId: string, options?: { path?: string }) => string;
  navigateToApp: (appId: string, options?: { path?: string }) => unknown;
}

/**
 * The application service when Ruleset management is registered, `undefined` otherwise (the
 * plugin is optional, so the link is only offered when the app exists).
 */
export const useRulesetManagementApplication = ():
  | RulesetManagementApplication
  | undefined => {
  const application = getCore().application;
  const applications = useObservable(
    application.applications$,
    NO_APPLICATIONS,
  );

  return applications.has(RULESET_MANAGEMENT_APP_ID) ? application : undefined;
};

interface RulesetManagementLinkProps {
  application: RulesetManagementApplication;
  /** Integration to open. Without it, the link opens the list of integrations. */
  integration?: { id: string; space: string };
  /** Text of the link. Defaults to the name of the page. */
  children?: React.ReactNode;
  /** Opens the page in a new tab, for pages with unsaved changes. */
  newTab?: boolean;
  'data-test-subj'?: string;
}

/** Link to Ruleset management > Overview, or to one of the integrations it lists. */
export const RulesetManagementLink = ({
  application,
  integration,
  children,
  newTab = false,
  'data-test-subj': dataTestSubj,
}: RulesetManagementLinkProps) => {
  const options = integration
    ? {
        path: `#/integrations/${encodeURIComponent(
          integration.id,
        )}?space=${encodeURIComponent(integration.space)}`,
      }
    : undefined;

  return (
    <EuiLink
      href={application.getUrlForApp(RULESET_MANAGEMENT_APP_ID, options)}
      data-test-subj={dataTestSubj}
      {...(newTab
        ? { target: '_blank', rel: 'noopener noreferrer', external: true }
        : {
            onClick: (event: React.MouseEvent) => {
              event.preventDefault();
              application.navigateToApp(RULESET_MANAGEMENT_APP_ID, options);
            },
          })}
    >
      {children ??
        i18n.translate('wazuh.common.rulesetManagement.overviewLink', {
          defaultMessage: 'Ruleset management > Overview',
        })}
    </EuiLink>
  );
};
