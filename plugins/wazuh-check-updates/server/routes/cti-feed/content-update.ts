import { IRouter } from 'opensearch-dashboards/server';
import {
  CTI_CONTENT_UPDATE_PRIVILEGE,
  contentManagerRoutes,
  routes,
} from '../../../common/constants';

interface ContentManagerError {
  statusCode?: number;
  message?: string;
  meta?: { statusCode?: number; body?: { message?: string } };
}

/**
 * Requests an on-demand sync of the CTI content. The indexer evaluates the
 * request as the current user, so its own privileges gate the action.
 */
export const getCtiFeedContentUpdateRoute = (router: IRouter) => {
  router.post(
    {
      path: routes.ctiFeedContentUpdate,
      validate: false,
    },
    async (context, _request, response) => {
      try {
        const result =
          await context.core.opensearch.client.asCurrentUser.transport.request({
            method: 'POST',
            path: contentManagerRoutes.contentUpdate,
          });

        return response.ok({
          body: {
            message: 'CTI content update requested',
            ...((result.body as Record<string, unknown>) ?? {}),
          },
        });
      } catch (error) {
        const { statusCode, message, meta } = error as ContentManagerError;
        const status = meta?.statusCode ?? statusCode ?? 500;
        // The security exception names the user and its backend roles: keep them out
        // of the browser, which only needs to know a privilege is missing.
        const reason =
          status === 403
            ? `missing privilege ${CTI_CONTENT_UPDATE_PRIVILEGE}`
            : meta?.body?.message || message || String(error);

        return response.customError({
          statusCode: status,
          body: {
            message: `Could not update the CTI content: ${reason}`,
          },
        });
      }
    },
  );
};
