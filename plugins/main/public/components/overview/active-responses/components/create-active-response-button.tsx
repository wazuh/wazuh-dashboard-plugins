import React from 'react';
import { EuiButton } from '@elastic/eui';
import useObservable from 'react-use/lib/useObservable';
import { RedirectAppLinks } from '../../../../../../../src/plugins/opensearch_dashboards_react/public';
import { getCore } from '../../../../kibana-services';
import {
  getCreateActiveResponseUrl,
  isActiveResponsesRegistered,
} from '../../../common/welcome/home-overview/utils/navigation';

const NO_APPLICATIONS: ReadonlyMap<string, unknown> = new Map();

/**
 * Whether the Active Responses app is registered. It lives in the `wazuh-dashboard-notifications`
 * plugin, so the link to its create form is only offered when that plugin is installed.
 */
export const useActiveResponsesRegistered = (): boolean => {
  const applications = useObservable(
    getCore().application.applications$,
    NO_APPLICATIONS,
  );
  return isActiveResponsesRegistered(applications);
};

interface CreateActiveResponseButtonProps {
  label: string;
  dataTestSubj: string;
}

/** Button to the form that creates an active response, in the Active Responses app. */
export const CreateActiveResponseButton = ({
  label,
  dataTestSubj,
}: CreateActiveResponseButtonProps) => (
  <RedirectAppLinks application={getCore().application}>
    <EuiButton
      size='s'
      iconType='plusInCircle'
      href={getCreateActiveResponseUrl()}
      data-test-subj={dataTestSubj}
    >
      {label}
    </EuiButton>
  </RedirectAppLinks>
);
