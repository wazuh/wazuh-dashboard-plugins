import React, { useEffect, useState } from 'react';
import { EuiSpacer } from '@elastic/eui';
import { UI_LOGGER_LEVELS } from '../../../../../common/constants';
import { UI_ERROR_SEVERITIES } from '../../../../react-services/error-orchestrator/types';
import { getErrorOrchestrator } from '../../../../react-services/common-services';
import { RolesIndexerPermissionsCallout } from '../../components/indexer-permissions-callout';
import {
  AgentPolicy,
  getAgentReadScope,
} from '../../services/agent-read-scope';
import { GetPoliciesService } from '../../policies/services';
import { Role } from '../../roles/types/role.type';

/** Largest page the API accepts, so the policies are loaded in one request. */
const MAX_POLICIES = 100000;

interface RolesIndexerPermissionsProps {
  roles?: Role[];
  selectedRoleIds: number[];
}

/** Warns when the policies of the selected roles limit the agents that the user sees. */
export const RolesIndexerPermissions = ({
  roles = [],
  selectedRoleIds,
}: RolesIndexerPermissionsProps) => {
  const [policiesById, setPoliciesById] = useState<Record<string, AgentPolicy>>(
    {},
  );

  useEffect(() => {
    let isMounted = true;

    GetPoliciesService(0, MAX_POLICIES)
      .then(({ data }) => {
        if (isMounted) {
          setPoliciesById(
            Object.fromEntries(data.map(({ id, policy }) => [id, policy])),
          );
        }
      })
      .catch(error => {
        // The warning is a hint: without the policies, the form works as usual.
        getErrorOrchestrator().handleError({
          context: `${RolesIndexerPermissions.name}.getPolicies`,
          level: UI_LOGGER_LEVELS.ERROR,
          severity: UI_ERROR_SEVERITIES.UI,
          store: false,
          error: {
            error,
            message: error.message || error,
            title: error.name || error,
          },
        });
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const selectedPolicies = roles
    .filter(({ id }) => selectedRoleIds.includes(id))
    .flatMap(({ policies }) => policies)
    .map(id => policiesById[id])
    .filter(Boolean);

  if (!getAgentReadScope(selectedPolicies)) {
    return null;
  }

  return (
    <>
      <EuiSpacer />
      <RolesIndexerPermissionsCallout />
    </>
  );
};
