import React, { useEffect, useMemo, useState } from 'react';
import { EuiCallOut, EuiSpacer } from '@elastic/eui';
import { i18n } from '@osd/i18n';
import { FormattedMessage } from '@osd/i18n/react';
import { UI_LOGGER_LEVELS } from '../../../../../common/constants';
import { UI_ERROR_SEVERITIES } from '../../../../react-services/error-orchestrator/types';
import { getErrorOrchestrator } from '../../../../react-services/common-services';
import {
  IndexerPermissionsCallout,
  QueryInstructions,
} from '../../components/indexer-permissions-callout';
import { UsersAndDataAccessLink } from '../../components/users-and-data-access-link';
import {
  AgentPolicy,
  getAgentReadLimit,
} from '../../services/agent-read-limit';
import { GetPoliciesByIdsService } from '../../policies/services';
import { Role } from '../../roles/types/role.type';

interface RolesIndexerPermissionsProps {
  roles?: Role[];
  selectedRoleIds: number[];
}

interface LoadedPolicies {
  /** Selection that the policies belong to. */
  policyIds: number[];
  /** `null` when some of them could not be loaded. */
  policies: AgentPolicy[] | null;
}

/**
 * Policies in the order in which the API applies them: by role ID and, inside each role, in the
 * order of the role.
 */
const getPolicyIds = (roles: Role[], selectedRoleIds: number[]) =>
  roles
    .filter(({ id }) => selectedRoleIds.includes(id))
    .sort((first, second) => first.id - second.id)
    .flatMap(({ policies }) => policies);

const loadPolicies = async (
  policyIds: number[],
): Promise<AgentPolicy[] | null> => {
  const items = await GetPoliciesByIdsService([...new Set(policyIds)]);
  const policiesById = new Map(items.map(({ id, policy }) => [id, policy]));
  const policies = policyIds.flatMap(id => policiesById.get(id) ?? []);

  return policies.length === policyIds.length ? policies : null;
};

const UnknownLimitCallout = () => (
  <EuiCallOut
    color='warning'
    iconType='alert'
    data-test-subj='wzIndexerPermissionsUnknownCallout'
    title={i18n.translate('wazuh.security.indexerPermissions.unknownTitle', {
      defaultMessage: 'Could not check the policies of the selected roles',
    })}
  >
    <p>
      <FormattedMessage
        id='wazuh.security.indexerPermissions.unknownDescription'
        defaultMessage='If they limit the agents that the user sees, the data in the indexer needs the same limit in Indexer management > {usersAndDataAccess}.'
        values={{ usersAndDataAccess: <UsersAndDataAccessLink openInNewTab /> }}
      />
    </p>
  </EuiCallOut>
);

/** Warns when the policies of the selected roles limit the agents that the user sees. */
export const RolesIndexerPermissions = ({
  roles = [],
  selectedRoleIds,
}: RolesIndexerPermissionsProps) => {
  const [loaded, setLoaded] = useState<LoadedPolicies>();
  const selection = getPolicyIds(roles, selectedRoleIds).join(',');
  // The parent creates new arrays in each render: keep the same one while the selection is the same.
  const policyIds = useMemo(
    () => (selection ? selection.split(',').map(Number) : []),
    [selection],
  );

  useEffect(() => {
    if (policyIds.length === 0) {
      return;
    }

    let isCurrent = true;
    const setPolicies = (policies: AgentPolicy[] | null) => {
      if (isCurrent) {
        setLoaded({ policyIds, policies });
      }
    };

    loadPolicies(policyIds)
      .then(setPolicies)
      .catch(error => {
        setPolicies(null);
        getErrorOrchestrator().handleError({
          context: `${RolesIndexerPermissions.name}.loadPolicies`,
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
      isCurrent = false;
    };
  }, [policyIds]);

  // The user may have no permission to read some role of the mapping.
  const hasUnknownRoles = selectedRoleIds.some(
    selectedId => !roles.some(({ id }) => id === selectedId),
  );
  const isLoaded = loaded?.policyIds === policyIds;

  if (hasUnknownRoles || (isLoaded && !loaded?.policies)) {
    return (
      <>
        <EuiSpacer />
        <UnknownLimitCallout />
      </>
    );
  }

  const limit = isLoaded ? getAgentReadLimit(loaded?.policies ?? []) : null;

  if (!limit) {
    return null;
  }

  return (
    <>
      <EuiSpacer />
      <IndexerPermissionsCallout showGroupNote={limit.usesGroups}>
        <QueryInstructions
          query={limit.query}
          intro={
            <FormattedMessage
              id='wazuh.security.indexerPermissions.selectedRoles'
              defaultMessage='To apply the limit of the selected roles to the data, create an indexer role in Indexer management > {usersAndDataAccess} with this document-level security query, and map it to the user:'
              values={{
                usersAndDataAccess: <UsersAndDataAccessLink openInNewTab />,
              }}
            />
          }
        />
        <p>
          {i18n.translate('wazuh.security.indexerPermissions.otherMappings', {
            defaultMessage:
              'The query covers only the roles selected here. If the user also gets roles from other mappings, select all of them here to see the combined query, without saving the changes.',
          })}
        </p>
      </IndexerPermissionsCallout>
    </>
  );
};
