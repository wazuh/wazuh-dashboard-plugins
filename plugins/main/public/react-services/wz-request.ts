/*
 * Wazuh app - API request service
 * Copyright (C) 2015-2022 Wazuh, Inc.
 *
 * This program is free software; you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation; either version 2 of the License, or
 * (at your option) any later version.
 *
 * Find more information about this on the LICENSE file.
 */
import { AppState } from './app-state';
import { ApiCheck } from './wz-api-check';
import { WzAuthentication } from './wz-authentication';
import { WzMisc } from '../factories/misc';
import IApiResponse from './interfaces/api-response.interface';
import {
  getCore,
  getHttp,
  getToasts,
  getWazuhCorePlugin,
} from '../kibana-services';
import {
  PLUGIN_PLATFORM_REQUEST_HEADERS,
  PLUGIN_PLATFORM_SYSTEM_REQUEST_HEADERS,
} from '../../common/constants';
import { request, isLoggingOut } from '../services/request-handler';
import { BehaviorSubject } from 'rxjs';
import { first, distinctUntilChanged } from 'rxjs/operators';
import { throttle } from 'lodash';
import store from '../redux/store';
import { i18n } from '@osd/i18n';

const MESSAGES = {
  NO_API_AVAILABLE_CCS: i18n.translate('wazuh.core.request.noApiAvailableCcs', {
    defaultMessage:
      'No API hosts available to connect. Ensure all configured hosts fulfill the connection and compatibility requirements. Run the health check to update the check status and refresh the page.',
  }),
  NO_API_AVAILABLE: i18n.translate('wazuh.core.request.noApiAvailable', {
    defaultMessage:
      'The API host is not available. Verify the connection and compatibility in Dashboard Management > Server API. Run the health check to update the check status and refresh the page.',
  }),
  NO_API_SELECTED_CCS: i18n.translate('wazuh.core.request.noApiSelectedCcs', {
    defaultMessage:
      'There is no selected server API. Ensure a server API is selected and is online.',
  }),
  NO_API_SELECTED: i18n.translate('wazuh.core.request.noApiSelected', {
    defaultMessage:
      'There is no selected server API. Go to Dashboard Management > Server API to verify the connection.',
  }),
};

// throttle to avoid multiple toasts
const displayAPINotAvailableToast = throttle(({ title, text }) => {
  getToasts().add({
    color: 'warning',
    title,
    text,
  });
}, 500);

export class WzRequest {
  static wazuhConfig: any;
  static serverAPIAvailable$ = new BehaviorSubject(true);
  static recoveringPrimaryApi: Promise<boolean> | null = null;
  static noServerAPIToast: ReturnType<
    ReturnType<typeof getToasts>['add']
  > | null = null;
  static serverAPIAvailableChanged$ = this.serverAPIAvailable$.pipe(
    distinctUntilChanged(),
  );

  static async setupAPIInCookie() {
    const currentApiDataCookie = AppState.getCurrentAPI();
    let currentApiID;

    if (currentApiDataCookie) {
      try {
        currentApiID = JSON.parse(currentApiDataCookie).id;
        if (currentApiID) {
          const response = await ApiCheck.checkStored(currentApiID);
          if (response?.data?.data?.cluster_info) {
            const apiID = response?.data?.idChanged || currentApiID;
            AppState.setClusterInfo(response.data.data.cluster_info);
            AppState.setCurrentAPI(
              JSON.stringify({
                name: response.data.data.cluster_info.cluster,
                id: apiID,
              }),
            );
            return true;
          }
        }
      } catch {}
    }
  }

  static async setupAPIHealthCheck() {
    const { checks } = await getCore()
      .healthCheck.status$.pipe(first())
      .toPromise();
    const check = checks.find(
      ({ name, status }) =>
        name === 'server-api:connection-compatibility' && status === 'finished',
    );
    if (check?.data?.[0]) {
      const first = check.data[0];
      const availableApiID =
        first.connection && first.compatibility ? first.id : null;

      if (availableApiID) {
        // The health check result may be stale: a failure here falls through to the next method
        try {
          const response = await ApiCheck.checkStored(availableApiID);
          if (response?.data?.data?.cluster_info) {
            // WORKAROUND: this sets the API according to the return taking into account the warning
            const apiID = response?.data?.idChanged || availableApiID;
            AppState.setClusterInfo(response?.data?.data?.cluster_info);
            AppState.setCurrentAPI(
              JSON.stringify({
                name: response?.data?.data?.cluster_info?.cluster,
                id: apiID,
              }),
            );
            return true;
          }
        } catch {}
      }
    }
  }

  static async setupAPITryHosts() {
    try {
      const hosts = await getCore().http.get('/hosts/apis');
      if (!hosts?.length) {
        return;
      }
      const host = hosts[0];
      try {
        const response = await ApiCheck.checkStored(host.id);
        if (response?.data?.data?.cluster_info) {
          const apiID = response?.data?.idChanged || host.id;
          AppState.setClusterInfo(response?.data?.data?.cluster_info);
          AppState.setCurrentAPI(
            JSON.stringify({
              name: response?.data?.data?.cluster_info?.cluster,
              id: apiID,
            }),
          );
          return true;
        }
      } catch {}
    } catch {}
  }

  static async setupAPI({
    notifyUnavailable = false,
  }: { notifyUnavailable?: boolean } = {}) {
    const methods = [
      this.setupAPIInCookie,
      this.setupAPIHealthCheck,
      this.setupAPITryHosts,
    ];

    for (const fn of methods) {
      const isSet = await fn.call(this);

      if (isSet) {
        this.serverAPIAvailable$.next(true);
        return;
      }
    }

    this.serverAPIAvailable$.next(false);
    // At app start the token refresh that follows already reports the outage
    if (!notifyUnavailable) {
      return;
    }
    const isCCS = store.getState()?.appStateReducers?.isCCS ?? false;
    // One warning at a time, dropped as soon as a request reaches the API again
    if (this.noServerAPIToast) {
      getToasts().remove(this.noServerAPIToast);
    } else {
      this.serverAPIAvailableChanged$
        .pipe(first(isAvailable => isAvailable))
        .subscribe(() => {
          if (this.noServerAPIToast) {
            getToasts().remove(this.noServerAPIToast);
          }
          this.noServerAPIToast = null;
        });
    }
    this.noServerAPIToast = getToasts().add({
      color: 'danger',
      text: isCCS ? MESSAGES.NO_API_AVAILABLE_CCS : MESSAGES.NO_API_AVAILABLE,
      toastLifeTimeMs: 120000,
    });
  }

  private static async runPrimaryApiRecovery(
    asSystemRequest = false,
  ): Promise<boolean> {
    try {
      const hosts = await getCore().http.get('/hosts/apis', {
        asSystemRequest,
      });
      const host = hosts?.[0];
      if (!host?.id) {
        return false;
      }

      const response = await ApiCheck.checkApi(host, true, {
        asSystemRequest,
      });
      const clusterInfo = response?.data || {};
      if (!clusterInfo || !clusterInfo.cluster) {
        return false;
      }

      AppState.setClusterInfo(clusterInfo);
      AppState.setCurrentAPI(
        JSON.stringify({
          name: clusterInfo.cluster,
          id: host.id,
        }),
      );

      this.serverAPIAvailable$.next(true);
      return true;
    } catch {
      return false;
    }
  }

  static recoverPrimaryAPI(asSystemRequest = false): Promise<boolean> {
    if (this.recoveringPrimaryApi) {
      return this.recoveringPrimaryApi;
    }

    this.recoveringPrimaryApi = this.runPrimaryApiRecovery(
      asSystemRequest,
    ).finally(() => {
      this.recoveringPrimaryApi = null;
    });

    return this.recoveringPrimaryApi;
  }

  static syncApiRequestPayloadWithSession(path: any, payload: any) {
    if (path !== '/api/request' || !payload || typeof payload !== 'object') {
      return payload;
    }
    if (payload?.body?.devTools === true) return payload;

    const currentApiId = JSON.parse(AppState.getCurrentAPI() || '{}').id;
    if (!currentApiId) return payload;

    return {
      ...payload,
      id: currentApiId,
      body:
        payload.body &&
        typeof payload.body === 'object' &&
        'idHost' in payload.body
          ? { ...payload.body, idHost: currentApiId }
          : payload.body,
    };
  }

  /**
   * Permorn a generic request
   * @param {String} method
   * @param {String} path
   * @param {Object} payload
   * @param {Object} extraOptions `asSystemRequest` flags a request the UI sends
   * on its own (a timer or poll) so it doesn't extend the user's session.
   */
  static async genericReq(
    method,
    path,
    payload: any = null,
    extraOptions: {
      shouldRetry?: boolean;
      checkCurrentApiIsUp?: boolean;
      overwriteHeaders?: any;
      asSystemRequest?: boolean;
    } = {
      shouldRetry: true,
      checkCurrentApiIsUp: true,
      overwriteHeaders: {},
    },
  ) {
    const shouldRetry =
      typeof extraOptions.shouldRetry === 'boolean'
        ? extraOptions.shouldRetry
        : true;
    const checkCurrentApiIsUp =
      typeof extraOptions.checkCurrentApiIsUp === 'boolean'
        ? extraOptions.checkCurrentApiIsUp
        : true;
    const overwriteHeaders =
      typeof extraOptions.overwriteHeaders === 'object'
        ? extraOptions.overwriteHeaders
        : {};
    const asSystemRequest = extraOptions.asSystemRequest === true;
    try {
      if (!method || !path) {
        throw new Error('Missing parameters');
      }
      const timeout = await getWazuhCorePlugin().configuration.get('timeout');

      const url = getHttp().basePath.prepend(path);
      const options = {
        method: method,
        headers: {
          ...PLUGIN_PLATFORM_REQUEST_HEADERS,
          'content-type': 'application/json',
          ...(asSystemRequest ? PLUGIN_PLATFORM_SYSTEM_REQUEST_HEADERS : {}),
          ...overwriteHeaders,
        },
        url: url,
        data: payload,
        timeout: timeout,
      };

      const data = await request(options);
      this.serverAPIAvailable$.next(true);

      if (data['error']) {
        throw new Error(data['error']);
      }

      return Promise.resolve(data);
    } catch (error) {
      //if the requests fails, we need to check if the API is down
      if (checkCurrentApiIsUp && !isLoggingOut()) {
        const currentApi = JSON.parse(AppState.getCurrentAPI() || '{}');
        if (currentApi && currentApi.id) {
          try {
            const checkStoredResponse = await ApiCheck.checkStored(
              currentApi.id,
              false,
              { asSystemRequest },
            );
            const nextApiID = checkStoredResponse?.data?.idChanged;
            const clusterInfo = checkStoredResponse?.data?.data?.cluster_info;

            if (nextApiID && nextApiID !== currentApi.id && clusterInfo) {
              AppState.setClusterInfo(clusterInfo);
              AppState.setCurrentAPI(
                JSON.stringify({
                  name: clusterInfo.cluster,
                  id: nextApiID,
                }),
              );

              return this.genericReq(
                method,
                path,
                this.syncApiRequestPayloadWithSession(path, payload),
                {
                  shouldRetry,
                  checkCurrentApiIsUp: false,
                  overwriteHeaders,
                  asSystemRequest,
                },
              );
            }
          } catch (error) {
            // A check that timed out means the API is slow, not down (e.g. it
            // is hashing a large merged.mg): keep the user on the page and let
            // the caller handle the original error.
            if (error?.code !== 'ECONNABORTED') {
              const recovered = await this.recoverPrimaryAPI(asSystemRequest);
              if (recovered) {
                return this.genericReq(
                  method,
                  path,
                  this.syncApiRequestPayloadWithSession(path, payload),
                  {
                    shouldRetry,
                    checkCurrentApiIsUp: false,
                    overwriteHeaders,
                    asSystemRequest,
                  },
                );
              }

              const wzMisc = new WzMisc();
              wzMisc.setApiIsDown(true);
              this.serverAPIAvailable$.next(false);
              const title = i18n.translate(
                'wazuh.core.request.apiNotAvailableTitle',
                {
                  defaultMessage: 'API with ID [{apiId}] is not available.',
                  values: { apiId: currentApi.id },
                },
              );
              const text = i18n.translate(
                'wazuh.core.request.apiNotAvailableText',
                {
                  defaultMessage:
                    'This could indicate a problem reaching the configured Manager API. Cause: {cause}',
                  values: { cause: error.message },
                },
              );

              displayAPINotAvailableToast({ title, text });

              throw new Error(`${title} ${text}`);
            }
          }
        }
      }
      const errorMessage =
        (error &&
          error.response &&
          error.response.data &&
          error.response.data.message) ||
        (error || {}).message;
      if (
        typeof errorMessage === 'string' &&
        errorMessage.includes('status code 401') &&
        shouldRetry
      ) {
        try {
          await WzAuthentication.refresh(true, { asSystemRequest });
          return this.genericReq(
            method,
            path,
            this.syncApiRequestPayloadWithSession(path, payload),
            { shouldRetry: false, asSystemRequest },
          );
        } catch (error) {
          return ((error || {}).data || {}).message || false
            ? Promise.reject(
                this.returnErrorInstance(error, error.data.message),
              )
            : Promise.reject(this.returnErrorInstance(error, error.message));
        }
      }
      return errorMessage
        ? Promise.reject(this.returnErrorInstance(error, errorMessage))
        : Promise.reject(
            this.returnErrorInstance(
              error,
              i18n.translate('wazuh.core.request.serverDidNotRespond', {
                defaultMessage: 'Server did not respond',
              }),
            ),
          );
    }
  }

  /**
   * Perform a request to the Wazuh API
   * @param {String} method Eg. GET, PUT, POST, DELETE
   * @param {String} path API route
   * @param {Object} body Request body
   */
  static async apiReq(
    method,
    path,
    body,
    options: {
      checkCurrentApiIsUp?: boolean;
      returnOriginalResponse?: boolean;
      asSystemRequest?: boolean;
    } = { checkCurrentApiIsUp: true, returnOriginalResponse: false },
  ): Promise<IApiResponse<any>> {
    try {
      if (!method || !path || !body) {
        throw new Error('Missing parameters');
      }

      const getGenericReqOptions = (options: {
        checkCurrentApiIsUp?: boolean;
        returnOriginalResponse?: boolean;
        asSystemRequest?: boolean;
      }) => {
        const { returnOriginalResponse, ...restOptions } = options;
        return restOptions;
      };

      const returnOriginalResponse = options?.returnOriginalResponse;
      const optionsToGenericReq = returnOriginalResponse
        ? getGenericReqOptions(options)
        : options;

      const id = JSON.parse(AppState.getCurrentAPI() as string).id;

      if (!id) {
        const isCCS = store.getState()?.appStateReducers?.isCCS ?? false;
        return Promise.reject(
          new Error(
            isCCS ? MESSAGES.NO_API_SELECTED_CCS : MESSAGES.NO_API_SELECTED,
          ),
        );
      }
      const requestData = { method, path, body, id };
      const response = await this.genericReq(
        'POST',
        '/api/request',
        requestData,
        optionsToGenericReq,
      );

      if (returnOriginalResponse) {
        return response;
      }

      const hasFailed =
        (((response || {}).data || {}).data || {}).total_failed_items || 0;

      if (hasFailed) {
        const error =
          ((((response.data || {}).data || {}).failed_items || [])[0] || {})
            .error || {};
        const failed_ids =
          ((((response.data || {}).data || {}).failed_items || [])[0] || {})
            .id || {};
        const message =
          (response.data || {}).message ||
          i18n.translate('wazuh.core.request.unexpectedError', {
            defaultMessage: 'Unexpected error',
          });
        const errorMessage = `${message} (${error.code}) - ${error.message} ${
          failed_ids && failed_ids.length > 1
            ? ` Affected ids: ${failed_ids} `
            : ''
        }`;
        return Promise.reject(this.returnErrorInstance(null, errorMessage));
      }
      return Promise.resolve(response);
    } catch (error) {
      return ((error || {}).data || {}).message || false
        ? Promise.reject(this.returnErrorInstance(error, error.data.message))
        : Promise.reject(this.returnErrorInstance(error, error.message));
    }
  }

  /**
   * Perform a request to generate a CSV
   * @param {String} path
   * @param {Object} filters
   * @param {String[]} [fields] Fields to write, in order
   */
  static async csvReq(path, filters, fields?: string[]) {
    try {
      if (!path || !filters) {
        throw new Error('Missing parameters');
      }
      const id = JSON.parse(AppState.getCurrentAPI()).id;
      const requestData = {
        path,
        id,
        filters,
        ...(fields?.length ? { fields } : {}),
      };
      const data = await this.genericReq('POST', '/api/csv', requestData);
      return Promise.resolve(data);
    } catch (error) {
      return ((error || {}).data || {}).message || false
        ? Promise.reject(this.returnErrorInstance(error, error.data.message))
        : Promise.reject(this.returnErrorInstance(error, error.message));
    }
  }

  /**
   * Customize message and return an error object
   * @param error
   * @param message
   * @returns error
   */
  static returnErrorInstance(error: any, message: string | undefined) {
    if (!error || typeof error === 'string') {
      return new Error(message || error);
    }
    error.message = message;
    return error;
  }
}
