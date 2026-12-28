import React, { useState, useEffect, useMemo } from 'react';
import {
  EuiPageContent,
  EuiPageContentHeader,
  EuiPageContentHeaderSection,
  EuiPageContentBody,
  EuiTitle,
  EuiText,
} from '@elastic/eui';
import { i18n } from '@osd/i18n';
import { RolesMappingTable } from './components/roles-mapping-table';
import { RolesMappingEdit } from './components/roles-mapping-edit';
import { RolesMappingCreate } from './components/roles-mapping-create';
import { ErrorHandler } from '../../../react-services/error-handler';
import { WazuhSecurity } from '../../../factories/wazuh-security';
import { useApiService } from '../../common/hooks/useApiService';
import { usePagination } from '../../common/hooks/usePagination';
import { Role } from '../roles/types/role.type';
import RolesServices from '../roles/services';
import RulesServices from '../rules/services';
import { useSelector } from 'react-redux';
import { useRouterSearch } from '../../common/hooks/use-router-search';
import { useUserPermissionsRequirements } from '../../common/hooks/useUserPermissions';
import NavigationService from '../../../react-services/navigation-service';
import { getWazuhCorePlugin } from '../../../kibana-services';
import { UI_LOGGER_LEVELS } from '../../../../common/constants';
import { UI_ERROR_SEVERITIES } from '../../../react-services/error-orchestrator/types';
import { getErrorOrchestrator } from '../../../react-services/common-services';
import { withUserAuthorizationPrompt } from '../../common/hocs';
import { WzButtonPermissions } from '../../common/permissions/button';

const CREATE_PERMISSIONS = [{ action: 'security:create', resource: '*:*:*' }];

export const RolesMapping = withUserAuthorizationPrompt([
  { action: 'security:read', resource: 'role:id:*' },
  { action: 'security:read', resource: 'rule:id:*' },
])(() => {
  const [isEditingRule, setIsEditingRule] = useState(false);
  const [isCreatingRule, setIsCreatingRule] = useState(false);
  const [selectedRule, setSelectedRule] = useState({});
  const [rolesLoading, roles, rolesError] = useApiService<Role[]>(
    RolesServices.GetRoles,
    {},
  );
  // Derived while rendering: the flyout needs the names as soon as roles load
  const rolesEquivalences = useMemo(
    () =>
      (roles || []).reduce(
        (rolesObj, role) => ({ ...rolesObj, [role.id]: role.name }),
        {},
      ),
    [roles],
  );
  const [internalUsers, setInternalUsers] = useState([]);
  const [userFields, setUserFields] = useState<string[]>([]);
  const currentPlatform = useSelector(
    (state: any) => state.appStateReducers.currentPlatform,
  );

  const handlePaginationError = (error: any) => {
    const options = {
      context: `${RolesMapping.name}.getData`,
      level: UI_LOGGER_LEVELS.ERROR,
      severity: UI_ERROR_SEVERITIES.BUSINESS,
      store: true,
      error: {
        error: error,
        message: error.message || error,
        title: error.name || error,
      },
    };
    getErrorOrchestrator().handleError(options);
  };

  const {
    items: rules,
    loading: loadingTable,
    pageIndex,
    pageSize,
    totalItems,
    getData,
    refreshCurrentPage,
    onTableChange: handleTableChange,
    sorting,
  } = usePagination(RulesServices.GetRules, handlePaginationError, {
    field: 'id',
    direction: 'asc',
  });

  // Deep link (`&userName=`): open the create flyout with that internal user
  // selected. The value comes from the URL: nothing is saved without the
  // administrator, and `r'...'` is rejected because the Server API reads it as a
  // regular expression.
  const { userName: urlUserName } = useRouterSearch();
  const userName = /^r'.*'$/s.test(urlUserName) ? undefined : urlUserName;
  const [missingCreatePermissions] =
    useUserPermissionsRequirements(CREATE_PERMISSIONS);
  const isLinkedCreation = Boolean(
    userName && currentPlatform && !rolesLoading && !missingCreatePermissions,
  );

  useEffect(() => {
    getData();
  }, []);

  useEffect(() => {
    if (rolesError) {
      ErrorHandler.handle(
        i18n.translate('wazuh.security.rolesMapping.loadRolesError', {
          defaultMessage: 'There was an error loading roles',
        }),
      );
    }
  }, [rolesLoading]);

  const getInternalUsers = async () => {
    try {
      const wazuhSecurity = new WazuhSecurity();
      const users = await wazuhSecurity.security.getUsers();
      const _users = users
        .map((item, idx) => {
          return {
            id: idx,
            user: item.username,
            roles: [],
            full_name: item.full_name,
            email: item.email,
          };
        })
        .sort((a, b) => (a.user > b.user ? 1 : a.user < b.user ? -1 : 0));
      setInternalUsers(_users);
    } catch (error) {
      const options = {
        context: `${RolesMapping.name}.getInternalUsers`,
        level: UI_LOGGER_LEVELS.ERROR,
        severity: UI_ERROR_SEVERITIES.BUSINESS,
        store: true,
        error: {
          error: error,
          message: error.message || error,
          title: error.name || error,
        },
      };
      getErrorOrchestrator().handleError(options);
    }
  };

  useEffect(() => {
    if (currentPlatform) {
      getInternalUsers();
    }
  }, [currentPlatform]);

  useEffect(() => {
    getWazuhCorePlugin()
      .dashboardSecurity.fetchAuthContextFields()
      .then(setUserFields)
      .catch(error => {
        getErrorOrchestrator().handleError({
          context: `${RolesMapping.name}.fetchAuthContextFields`,
          level: UI_LOGGER_LEVELS.ERROR,
          severity: UI_ERROR_SEVERITIES.BUSINESS,
          store: false,
          error: {
            error: error,
            message: error.message || error,
            title: error.name || error,
          },
        });
      });
  }, []);

  const closeEditingFlyout = needRefresh => {
    if (needRefresh) {
      refreshCurrentPage();
    }
    setIsEditingRule(false);
  };

  const closeCreatingFlyout = needRefresh => {
    if (needRefresh) {
      refreshCurrentPage();
    }
    setIsCreatingRule(false);
    if (urlUserName !== undefined) {
      // So that closing it does not reopen it, also after a refresh
      NavigationService.getInstance().updateAndNavigateSearchParams(
        { userName: null },
        { replace: true },
      );
    }
  };

  let editFlyout;
  if (isEditingRule) {
    editFlyout = (
      <RolesMappingEdit
        rule={selectedRule}
        closeFlyout={closeEditingFlyout}
        rolesEquivalences={rolesEquivalences}
        roles={roles}
        internalUsers={internalUsers}
        onSave={async () => await refreshCurrentPage()}
        currentPlatform={currentPlatform}
        userFields={userFields}
      />
    );
  }
  let createFlyout;
  if (isCreatingRule || isLinkedCreation) {
    createFlyout = (
      <RolesMappingCreate
        // The rule editor reads the preselected user only on mount
        key={userName}
        closeFlyout={closeCreatingFlyout}
        rolesEquivalences={rolesEquivalences}
        roles={roles}
        internalUsers={internalUsers}
        onSave={async () => await refreshCurrentPage()}
        currentPlatform={currentPlatform}
        userFields={userFields}
        userName={userName}
      />
    );
  }
  return (
    <EuiPageContent
      // The app root renders the main landmark
      role={null}
    >
      <EuiPageContentHeader>
        <EuiPageContentHeaderSection>
          <EuiTitle>
            <h2>
              {i18n.translate('wazuh.security.rolesMapping.title', {
                defaultMessage: 'Roles mapping',
              })}
            </h2>
          </EuiTitle>
          <EuiText size='s' color='subdued'>
            {i18n.translate('wazuh.security.rolesMapping.description', {
              defaultMessage:
                "Give Wazuh roles to the users who sign in to the dashboard. Each role mapping gives its roles to the users who match its rules. The rules check the signed-in user's authentication context: user name, backend roles and indexer roles. This only applies when run as is enabled.",
            })}
          </EuiText>
        </EuiPageContentHeaderSection>
        <EuiPageContentHeaderSection>
          {!loadingTable && (
            <div>
              <WzButtonPermissions
                buttonType='default'
                permissions={CREATE_PERMISSIONS}
                onClick={() => {
                  setIsCreatingRule(true);
                }}
              >
                {i18n.translate('wazuh.security.rolesMapping.createButton', {
                  defaultMessage: 'Create Role mapping',
                })}
              </WzButtonPermissions>
              {editFlyout}
            </div>
          )}
          {/* Outside the loading check: reloading must not reset the flyout */}
          {createFlyout}
        </EuiPageContentHeaderSection>
      </EuiPageContentHeader>
      <EuiPageContentBody>
        <RolesMappingTable
          rolesEquivalences={rolesEquivalences}
          loading={loadingTable || rolesLoading}
          rules={rules}
          editRule={item => {
            setSelectedRule(item);
            setIsEditingRule(true);
          }}
          updateRules={refreshCurrentPage}
          pageIndex={pageIndex}
          pageSize={pageSize}
          totalItems={totalItems}
          onTableChange={handleTableChange}
          sorting={sorting}
        ></RolesMappingTable>
      </EuiPageContentBody>
    </EuiPageContent>
  );
});
