import { useState } from 'react';
import { useDispatch, useSelector } from 'react-redux';
import { i18n } from '@osd/i18n';
import { EnhancedFieldConfiguration } from '../form/types';
import { getUiSettings } from '../../../kibana-services';
import { ErrorHandler } from '../../../react-services/error-management/error-handler/error-handler';
import { updateAppConfig } from '../../../redux/actions/appConfigActions';
import { AppRootState } from '../../../redux/types';

export interface ServerEndpointFields {
  address: EnhancedFieldConfiguration;
  port: EnhancedFieldConfiguration;
  path: EnhancedFieldConfiguration;
}

/* The agent takes the address, the port and the path prefix as a single
endpoint, but the forms ask for them separately so each keeps the validation
that fits it -- a combined string could no longer be checked as a hostname. They
are remembered together: a remembered address whose port or prefix was dropped
would prefill an endpoint the operator never used. */
const SERVER_ENDPOINT_SETTINGS = [
  { field: 'address', setting: 'enrollment.dns' },
  { field: 'port', setting: 'enrollment.port' },
  { field: 'path', setting: 'enrollment.path' },
] as const;

type ServerEndpointOverrides = Record<keyof ServerEndpointFields, boolean>;

/* A setting forced through `uiSettings.overrides` in the configuration file
cannot be saved, so the forms lock its input to the forced value. */
export const getServerEndpointOverrides = (): ServerEndpointOverrides =>
  Object.fromEntries(
    SERVER_ENDPOINT_SETTINGS.map(({ field, setting }) => [
      field,
      getUiSettings().isOverridden(setting),
    ]),
  ) as ServerEndpointOverrides;

/* The props that lock a form field to its forced value, with the reason shown
over the input. */
export const getOverriddenFieldProps = (isOverridden: boolean) =>
  isOverridden
    ? {
        disabled: true,
        disabledReason: i18n.translate(
          'wazuh.common.rememberServerEndpoint.overriddenFieldTooltip',
          {
            defaultMessage:
              'This value is set in the dashboard configuration file and cannot be changed here.',
          },
        ),
      }
    : {};

export const useRememberServerEndpoint = (fields: ServerEndpointFields) => {
  const dispatch = useDispatch();
  const configuration = useSelector(
    (state: AppRootState) => state.appConfig.data,
  );
  /* The position asked for while it is being saved. */
  const [pending, setPending] = useState<boolean | null>(null);
  /* The endpoint is remembered as a whole, so a single forced setting already
  fixes what the forms are prefilled with: the switch stays on and cannot be
  turned off. */
  const [isOverridden] = useState(() =>
    Object.values(getServerEndpointOverrides()).some(Boolean),
  );
  /* Read from what is saved and not kept here, so it is still right after the
  step that holds the switch is closed and opened again. Editing any of the three
  takes the endpoint away from it without forgetting it. */
  const isSaved =
    Boolean(fields.address.value) &&
    SERVER_ENDPOINT_SETTINGS.every(
      ({ field, setting }) =>
        String(configuration[setting] ?? '') === String(fields[field].value),
    );

  const save = async (remember: boolean): Promise<void> => {
    try {
      // WORKAROUND: this could be done through the getWazuhCorePlugin().configuration but it requires the addition of a setter method
      const saved = await Promise.all(
        SERVER_ENDPOINT_SETTINGS.map(({ field, setting }) =>
          remember
            ? getUiSettings().set(setting, fields[field].value)
            : getUiSettings().remove(setting),
        ),
      );
      /* A refused change is reported by returning `false`, after its own toast. */
      if (saved.includes(false)) {
        return;
      }
      /* The settings reach the store only when the app config is loaded, so
      what is read from it would stay stale until a reload. */
      dispatch(
        updateAppConfig(
          Object.fromEntries(
            SERVER_ENDPOINT_SETTINGS.map(({ field, setting }) => [
              setting,
              remember ? fields[field].value : '',
            ]),
          ),
        ),
      );
    } catch (error) {
      ErrorHandler.handleError(error, {
        message: error.message,
        title: i18n.translate(
          'wazuh.common.rememberServerEndpoint.saveErrorTitle',
          { defaultMessage: 'Error saving the server endpoint configuration' },
        ),
      });
    }
  };

  const onToggle = async (checked: boolean) => {
    if (isOverridden || pending !== null) {
      return;
    }
    setPending(checked);
    await save(checked);
    setPending(null);
  };

  /* What is saved can always be forgotten. */
  const isDisabled =
    isOverridden ||
    (!isSaved &&
      (!fields.address.value ||
        SERVER_ENDPOINT_SETTINGS.some(({ field }) => !!fields[field].error)));

  return {
    isRemembered: isOverridden || (pending ?? isSaved),
    isDisabled,
    isOverridden,
    onToggle,
  };
};
