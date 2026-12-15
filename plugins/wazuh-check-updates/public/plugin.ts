import { i18n } from '@osd/i18n';
import {
  AppMountParameters,
  CoreSetup,
  CoreStart,
  DEFAULT_NAV_GROUPS,
  Plugin,
  PluginInitializerContext,
} from 'opensearch-dashboards/public';
import type { WazuhCheckUpdatesPluginConfigType } from '../server/index';
import {
  AppPluginStartDependencies,
  WazuhCheckUpdatesPluginSetup,
  WazuhCheckUpdatesPluginStart,
} from './types';
import { UpdatesNotification } from './components/updates-notification';
import { DismissNotificationCheck } from './components/dismiss-notification-check';
import {
  setCore,
  setWazuhCore,
  setCtiRegistrationStatusPollIntervalSec,
  setFieldFormats,
} from './plugin-services';
import { getAvailableUpdates } from './services';
import { formatCtiNumber } from './services/cti-number-format';
import { sessionExpiryInterceptor } from './services/session-expiry';
import { CtiRegisterNotification } from './shared-components/cti-registration/components/cti-register-notification';
import { CtiFeedSyncStatus } from './shared-components/cti-feed-sync-status';
import {
  CTI_FEED_APP_ID,
  CTI_FEED_APP_ORDER,
  THREAT_INTELLIGENCE_APP_CATEGORY,
  THREAT_INTELLIGENCE_NAV_CATEGORY,
} from '../common/cti-feed';

const getCtiFeedAppTitle = () =>
  i18n.translate('wazuhCheckUpdates.ctiFeed.app.title', {
    defaultMessage: 'CTI Feed',
  });

export class WazuhCheckUpdatesPlugin
  implements Plugin<WazuhCheckUpdatesPluginSetup, WazuhCheckUpdatesPluginStart>
{
  constructor(
    private readonly initializerContext: PluginInitializerContext<WazuhCheckUpdatesPluginConfigType>,
  ) {}

  public setup(core: CoreSetup): WazuhCheckUpdatesPluginSetup {
    // In setup, so it sees a 401 before the security plugin's interceptor,
    // registered in its start(), reloads the page.
    core.http.intercept(sessionExpiryInterceptor);
    // The CTI feed app is always registered: `ctiRegistrationUiEnabled` only
    // decides whether the bottom bar that invites users to register is shown.
    this.registerCtiFeedApp(core);
    return {};
  }

  private registerCtiFeedApp(core: CoreSetup) {
    core.application.register({
      id: CTI_FEED_APP_ID,
      title: getCtiFeedAppTitle(),
      euiIconType: 'globe',
      order: CTI_FEED_APP_ORDER,
      category: THREAT_INTELLIGENCE_APP_CATEGORY,
      mount: async (params: AppMountParameters) => {
        const [coreStart] = await core.getStartServices();
        const { renderCtiFeedApp } = await import('./components/cti-feed');
        return renderCtiFeedApp(coreStart, params);
      },
    });

    // The new navigation is populated by nav groups, not by the app category.
    const navGroup = core.chrome?.navGroup;
    if (navGroup?.getNavGroupEnabled?.() && navGroup.addNavLinksToGroup) {
      navGroup.addNavLinksToGroup(DEFAULT_NAV_GROUPS.all, [
        {
          id: CTI_FEED_APP_ID,
          title: getCtiFeedAppTitle(),
          order: CTI_FEED_APP_ORDER,
          category: THREAT_INTELLIGENCE_NAV_CATEGORY,
        },
      ]);
    }
  }

  public start(
    core: CoreStart,
    plugins: AppPluginStartDependencies,
  ): WazuhCheckUpdatesPluginStart {
    setCore(core);
    setWazuhCore(plugins.wazuhCore);
    setFieldFormats(plugins.data.fieldFormats);

    const { ctiRegistrationUiEnabled, ctiRegistrationStatusPollIntervalSec } =
      this.initializerContext.config.get();

    setCtiRegistrationStatusPollIntervalSec(
      ctiRegistrationStatusPollIntervalSec,
    );

    return {
      UpdatesNotification,
      getAvailableUpdates,
      DismissNotificationCheck,
      ctiRegistrationUiEnabled,
      ctiRegistrationStatusPollIntervalSec,
      CtiRegisterNotification,
      CtiFeedSyncStatus,
      formatNumber: formatCtiNumber,
    };
  }

  public stop() {}
}
