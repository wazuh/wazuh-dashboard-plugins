import { useEffect } from 'react';
import { i18n } from '@osd/i18n';
import { getOnAppLeave } from '../../../../kibana-services';
import NavigationService from '../../../../react-services/navigation-service';

/* Asks before the page is left while `active`. The platform covers leaving the
app, reloading and closing the tab; the block covers the routes of this app,
which the platform does not see. */
export const useLeaveGuard = (active: boolean, message: string) => {
  useEffect(() => {
    if (!active) {
      return;
    }

    const onAppLeave = getOnAppLeave();

    onAppLeave(actions =>
      actions.confirm(
        message,
        i18n.translate('wazuh.endpointsSummary.leaveGuard.title', {
          defaultMessage: 'Leave the page?',
        }),
      ),
    );

    /* The router cannot undo a change of the URL it did not make itself (a
    link, the Back button), so a declined one is put back here. */
    const guardedUrl = window.location.href;
    const unblock = NavigationService.getInstance()
      .getHistory()
      .block(() => {
        if (window.confirm(message)) {
          return undefined;
        }
        if (window.location.href !== guardedUrl) {
          window.history.replaceState(window.history.state, '', guardedUrl);
        }

        return false;
      });

    return () => {
      onAppLeave(actions => actions.default());
      unblock();
    };
  }, [active, message]);
};
