import React, { useEffect, useState } from 'react';
import { EuiButton, EuiEmptyPrompt, EuiLoadingContent } from '@elastic/eui';
import { i18n } from '@osd/i18n';
import { useRouterSearch } from '../common/hooks/use-router-search';
import { AutomationEditor } from './components/automation-editor';
import { AutomationsList } from './components/automations-list';
import { FINDINGS_CATEGORIES } from './constants';
import { useApplications } from './hooks/use-applications';
import { useRequest } from './hooks/use-request';
import {
  fetchAutomations,
  fetchCategories,
  fetchRules,
} from './services/automations-api';
import { isSupported, openView } from './utils/navigation';
import './response-automations.scss';

/** Everything the views share, read once so moving between them does not wait again. */
const fetchPageData = async () => {
  const categories = await fetchCategories();
  return { categories, ...(await fetchAutomations(categories)) };
};

export const ResponseAutomations = () => {
  const search = useRouterSearch() as Record<string, string | undefined>;
  const applications = useApplications();
  const page = useRequest(fetchPageData, []);
  const categories = page.data?.categories ?? FINDINGS_CATEGORIES;
  const rules = useRequest(() => fetchRules(categories), [categories.join()]);
  // The list is stale from a save until the reload ends. Without this, it would flash the old row.
  const [reloading, setReloading] = useState(false);

  useEffect(() => {
    if (!page.loading) {
      setReloading(false);
    }
  }, [page.loading]);

  if (applications.size && !isSupported(applications)) {
    return (
      <EuiEmptyPrompt
        iconType='bolt'
        title={
          <h2>
            {i18n.translate('wazuh.responseAutomations.page.unsupportedTitle', {
              defaultMessage: 'Response automations are not available',
            })}
          </h2>
        }
        body={
          <p>
            {i18n.translate('wazuh.responseAutomations.page.unsupportedBody', {
              defaultMessage:
                'They need the Alerting and Notifications plugins of the dashboard. Ask an administrator to install them.',
            })}
          </p>
        }
      />
    );
  }
  if (page.error) {
    return (
      <EuiEmptyPrompt
        iconType='alert'
        color='danger'
        title={
          <h2>
            {i18n.translate('wazuh.responseAutomations.page.errorTitle', {
              defaultMessage: 'The automations could not be loaded',
            })}
          </h2>
        }
        body={<p>{page.error}</p>}
        actions={
          <EuiButton onClick={page.reload}>
            {i18n.translate('wazuh.responseAutomations.page.retry', {
              defaultMessage: 'Try again',
            })}
          </EuiButton>
        }
        data-test-subj='responseAutomationsError'
      />
    );
  }
  if (!page.data || reloading) {
    return <EuiLoadingContent lines={5} />;
  }

  const editing =
    search.view === 'edit'
      ? page.data.automations.find(({ id }) => id === search.id)
      : undefined;
  if (search.view === 'create' || editing?.form) {
    return (
      <AutomationEditor
        key={editing?.id ?? search.response ?? 'create'}
        data={page.data}
        automation={editing}
        responseId={search.response}
        rules={rules.data ?? []}
        loadingRules={rules.loading}
        availableCategories={categories}
        onSaved={() => {
          setReloading(true);
          page.reload();
          openView({ view: 'list' });
        }}
        onCancel={() => openView({ view: 'list' })}
      />
    );
  }
  return (
    <AutomationsList
      data={page.data}
      loading={page.loading}
      rules={rules.data ?? []}
      applications={applications}
      onReload={page.reload}
    />
  );
};
