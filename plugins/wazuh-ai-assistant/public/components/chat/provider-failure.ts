import { i18n } from '@osd/i18n';

/** What the chat shows for a turn the provider rejected, instead of the provider's raw text. */
export interface ProviderFailureSummary {
  /** One plain sentence with the cause and the fix. */
  summary: string;
  /** Whether the fix is in the provider settings, so an "Edit provider" action belongs next to it. */
  fixedInProviderSettings: boolean;
}

/**
 * Explains 401, 403, 404 and 429 (`providerStatus`, persisted as `failureStatus`); `undefined`
 * otherwise, so the caller keeps the raw reason. A locked `settingsLocked` says to ask the
 * administrator; `null` (not known yet) gives no sentence for a fix in the provider settings.
 */
export function describeProviderFailure(
  status: number | undefined,
  settingsLocked: boolean | null,
): ProviderFailureSummary | undefined {
  const failure = describeStatus(status, settingsLocked === true);
  return failure?.fixedInProviderSettings && settingsLocked === null
    ? undefined
    : failure;
}

function describeStatus(
  status: number | undefined,
  settingsLocked: boolean,
): ProviderFailureSummary | undefined {
  switch (status) {
    case 401:
      return {
        summary: settingsLocked
          ? i18n.translate(
              'wazuhAiAssistant.chat.providerFailure.missingApiKey.locked',
              {
                defaultMessage:
                  'The provider needs a valid API key. Ask your administrator to set it.',
              },
            )
          : i18n.translate(
              'wazuhAiAssistant.chat.providerFailure.missingApiKey',
              {
                defaultMessage:
                  'The provider needs a valid API key. Set it in the provider settings.',
              },
            ),
        fixedInProviderSettings: true,
      };
    case 403:
      return {
        summary: settingsLocked
          ? i18n.translate(
              'wazuhAiAssistant.chat.providerFailure.accessDenied.locked',
              {
                defaultMessage:
                  'The provider refused the request. Ask your administrator to check the API key and the model.',
              },
            )
          : i18n.translate(
              'wazuhAiAssistant.chat.providerFailure.accessDenied',
              {
                defaultMessage:
                  'The provider refused the request. Check the API key and the model in the provider settings.',
              },
            ),
        fixedInProviderSettings: true,
      };
    case 404:
      return {
        summary: settingsLocked
          ? i18n.translate(
              'wazuhAiAssistant.chat.providerFailure.modelNotFound.locked',
              {
                defaultMessage:
                  'The provider did not find the model. Ask your administrator to check the model name and the URL.',
              },
            )
          : i18n.translate(
              'wazuhAiAssistant.chat.providerFailure.modelNotFound',
              {
                defaultMessage:
                  'The provider did not find the model. Check the model name and the URL in the provider settings.',
              },
            ),
        fixedInProviderSettings: true,
      };
    case 429:
      return {
        summary: i18n.translate(
          'wazuhAiAssistant.chat.providerFailure.rateLimited',
          {
            defaultMessage:
              'The provider is limiting requests. Wait a moment and try again.',
          },
        ),
        fixedInProviderSettings: false,
      };
    default:
      return undefined;
  }
}

/** Label of the action that opens the failed provider's settings form. */
export const editProviderLabel = () =>
  i18n.translate('wazuhAiAssistant.chat.providerFailure.editProviderButton', {
    defaultMessage: 'Edit provider',
  });
