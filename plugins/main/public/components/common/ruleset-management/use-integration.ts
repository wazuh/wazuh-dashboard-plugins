import { useEffect, useState } from 'react';
import {
  fetchIntegrationByTitle,
  IntegrationSummary,
} from '../welcome/home-overview/services/security-analytics.service';

/**
 * Integration of Ruleset management with that title. It is `undefined` while it loads and when its
 * state is not known: Ruleset management is not installed, the user has no access to the
 * integrations, or none has that title. With `titlePrefix` it is also `undefined` when it is
 * disabled but another integration whose title starts like that is enabled.
 */
export const useIntegration = (
  title: string,
  titlePrefix?: string,
): IntegrationSummary | undefined => {
  const [integration, setIntegration] = useState<IntegrationSummary>();

  useEffect(() => {
    let cancelled = false;
    setIntegration(undefined);
    fetchIntegrationByTitle(title, titlePrefix)
      .then(result => !cancelled && setIntegration(result))
      /* The state only improves the text around it, so a failure is not reported. */
      .catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [title, titlePrefix]);

  return integration;
};
