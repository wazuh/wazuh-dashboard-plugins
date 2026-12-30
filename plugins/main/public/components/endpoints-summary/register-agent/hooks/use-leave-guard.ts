import { useEffect } from 'react';
import { i18n } from '@osd/i18n';
import { getOnAppLeave } from '../../../../kibana-services';
import NavigationService from '../../../../react-services/navigation-service';

/* Time the router is given to undo a declined change of the URL. */
const UNDO_DELAY_MS = 200;

const getHistoryIndex = (): number | undefined =>
  (
    window as unknown as {
      navigation?: { currentEntry?: { index?: number } | null };
    }
  ).navigation?.currentEntry?.index;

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

    /* The router can only undo a declined change of the URL between entries
    it pushed itself, and this app is also moved through with links. So the
    router goes first, and a URL still changed afterwards is put back here:
    the index of the history entry says whether that is one step forward (a
    declined Back) or back (a declined link).
    ponytail: without the Navigation API (older Firefox and Safari) the
    direction is unknown, so the entry reached is overwritten instead, which
    costs that entry of the history. */
    const guardedUrl = window.location.href;
    const guardedIndex = getHistoryIndex();
    let pendingUndo: ReturnType<typeof setTimeout> | undefined;
    const unblock = NavigationService.getInstance()
      .getHistory()
      .block(() => {
        if (window.confirm(message)) {
          return undefined;
        }
        clearTimeout(pendingUndo);
        pendingUndo = setTimeout(() => {
          if (window.location.href === guardedUrl) {
            return;
          }

          const index = getHistoryIndex();

          if (guardedIndex === undefined || index === undefined) {
            window.history.replaceState(window.history.state, '', guardedUrl);
          } else if (index !== guardedIndex) {
            window.history.go(guardedIndex - index);
          }
        }, UNDO_DELAY_MS);

        return false;
      });

    return () => {
      clearTimeout(pendingUndo);
      onAppLeave(actions => actions.default());
      unblock();
    };
  }, [active, message]);
};
