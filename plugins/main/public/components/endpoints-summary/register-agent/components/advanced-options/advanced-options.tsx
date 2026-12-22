import React, { createContext, useContext, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  EuiBadge,
  EuiButton,
  EuiButtonEmpty,
  EuiConfirmModal,
  EuiFlexGroup,
  EuiFlexItem,
  EuiFlyout,
  EuiFlyoutBody,
  EuiFlyoutFooter,
  EuiFlyoutHeader,
  EuiSpacer,
  EuiText,
  EuiTitle,
} from '@elastic/eui';
import { i18n } from '@osd/i18n';
import { UseFormReturn } from '../../../../common/form/types';

type FormField = UseFormReturn['fields'][string] | undefined;

interface AdvancedOptionsProps {
  /* The name of the step the options belong to, shown above the flyout title. */
  stepTitle: string;
  /* The form fields the flyout edits. Cancel puts back the values they had when
  it was opened, and Reset to defaults the values the page started with. */
  fields: FormField[];
  /* What the options set right now, one entry per value in effect, such as
  `Port: 8443`. A value that comes from the settings is listed too, because it
  is in effect even though its input is hidden. */
  inUse: string[];
  /* Values the flyout edits outside the form fields, such as a switch held in
  the step's own state. `save` is called on open and returns what restores them
  on cancel. `isCustomized` tells whether they differ from their defaults. */
  state?: {
    isCustomized: boolean;
    save: () => () => void;
    reset: () => void;
  };
  /* Shown at the top of the flyout. */
  notice?: React.ReactNode;
  children: React.ReactNode;
}

/* Where the open step puts the button, beside its title. Without one, the
button is shown where the component is. */
export const AdvancedOptionsSlot = createContext<HTMLElement | null>(null);

/* Text inputs read `value` and switches `checked`, so both are set. */
const setFieldValue = (field: FormField, value: unknown) =>
  field?.onChange({ target: { value, checked: value } });

/**
 * A step's optional inputs, kept in a flyout so the step shows only what most
 * deployments need.
 *
 * The values set in the flyout stay in effect after it is closed, so the step
 * lists them. It flags itself as customized when a value is not the one the
 * page started with, or as having errors when one of them is invalid, since the
 * deployment commands stay blocked until it is fixed.
 */
const AdvancedOptions = ({
  stepTitle,
  fields,
  inUse,
  state,
  notice,
  children,
}: AdvancedOptionsProps) => {
  const [isOpen, setIsOpen] = useState(false);
  const [isConfirmingClose, setIsConfirmingClose] = useState(false);
  /* What the options were on open, to tell whether closing loses an edit. */
  const savedOnOpen = useRef({ values: [] as unknown[], inUse: '' });
  const slot = useContext(AdvancedOptionsSlot);
  const restore = useRef<() => void>(() => {});
  /* The fields as they are now: the ones captured on open hold the old values. */
  const currentFields = useRef(fields);
  currentFields.current = fields;
  const hasError = fields.some(field => Boolean(field?.error));
  const isCustomized =
    Boolean(state?.isCustomized) ||
    fields.some(field => field?.value !== field?.initialValue);
  const titleId = 'registerAgentAdvancedOptionsTitle';

  const open = () => {
    const savedValues = fields.map(field => field?.value);
    savedOnOpen.current = { values: savedValues, inUse: JSON.stringify(inUse) };
    const restoreState = state?.save();
    restore.current = () => {
      currentFields.current.forEach((field, index) => {
        if (field?.value !== savedValues[index]) {
          setFieldValue(field, savedValues[index]);
        }
      });
      restoreState?.();
    };
    setIsOpen(true);
  };

  const cancel = () => {
    restore.current();
    setIsConfirmingClose(false);
    setIsOpen(false);
  };

  /* `inUse` also covers the values held outside the form fields. */
  const hasChanges =
    JSON.stringify(inUse) !== savedOnOpen.current.inUse ||
    fields.some(
      (field, index) => field?.value !== savedOnOpen.current.values[index],
    );

  /* Closing without Apply puts the values back, so an edit is confirmed
  first rather than lost silently. */
  const requestClose = () => {
    if (hasChanges) {
      setIsConfirmingClose(true);
    } else {
      cancel();
    }
  };

  const reset = () => {
    fields.forEach(field => {
      if (!field?.disabled && field?.value !== field?.initialValue) {
        setFieldValue(field, field?.initialValue);
      }
    });
    state?.reset();
  };

  /* The values in use, the step status and the button share one line, so
  setting an option never pushes the step's content down. */
  const buttonGroup = (
    <EuiFlexGroup
      gutterSize='s'
      alignItems='center'
      justifyContent='flexEnd'
      responsive={false}
      wrap
    >
      {inUse.length ? (
        <EuiFlexItem grow={false}>
          <EuiText size='xs' color='subdued'>
            {i18n.translate('wazuh.endpointsSummary.advancedOptions.inUse', {
              defaultMessage: 'Advanced options in use:',
            })}
          </EuiText>
        </EuiFlexItem>
      ) : null}
      {inUse.map(value => (
        <EuiFlexItem grow={false} key={value}>
          <EuiBadge color='hollow'>{value}</EuiBadge>
        </EuiFlexItem>
      ))}
      {hasError || isCustomized ? (
        <EuiFlexItem grow={false}>
          {hasError ? (
            <EuiBadge color='danger'>
              {i18n.translate(
                'wazuh.endpointsSummary.advancedOptions.hasErrors',
                { defaultMessage: 'Has errors' },
              )}
            </EuiBadge>
          ) : (
            <EuiBadge color='primary'>
              {i18n.translate(
                'wazuh.endpointsSummary.advancedOptions.customized',
                { defaultMessage: 'Customized' },
              )}
            </EuiBadge>
          )}
        </EuiFlexItem>
      ) : null}
      <EuiFlexItem grow={false}>
        <EuiButton
          size='s'
          iconType='controlsHorizontal'
          onClick={open}
          data-test-subj='registerAgentAdvancedOptionsButton'
        >
          {i18n.translate('wazuh.endpointsSummary.advancedOptions.button', {
            defaultMessage: 'Advanced options',
          })}
        </EuiButton>
      </EuiFlexItem>
    </EuiFlexGroup>
  );

  return (
    <>
      {slot ? createPortal(buttonGroup, slot) : buttonGroup}
      {isOpen ? (
        <EuiFlyout
          ownFocus
          size='s'
          onClose={requestClose}
          aria-labelledby={titleId}
          className='registerAgentAdvancedOptionsFlyout'
        >
          <EuiFlyoutHeader hasBorder>
            <EuiText size='xs' color='subdued'>
              {stepTitle}
            </EuiText>
            <EuiTitle size='s'>
              <h2 id={titleId}>
                {i18n.translate(
                  'wazuh.endpointsSummary.advancedOptions.title',
                  { defaultMessage: 'Advanced options' },
                )}
              </h2>
            </EuiTitle>
          </EuiFlyoutHeader>
          <EuiFlyoutBody>
            {notice ? (
              <>
                {notice}
                <EuiSpacer size='m' />
              </>
            ) : null}
            {children}
          </EuiFlyoutBody>
          <EuiFlyoutFooter>
            <EuiFlexGroup
              justifyContent='spaceBetween'
              alignItems='center'
              responsive={false}
            >
              <EuiFlexItem grow={false}>
                <EuiButtonEmpty flush='left' onClick={reset}>
                  {i18n.translate(
                    'wazuh.endpointsSummary.advancedOptions.reset',
                    { defaultMessage: 'Reset to defaults' },
                  )}
                </EuiButtonEmpty>
              </EuiFlexItem>
              <EuiFlexItem grow={false}>
                <EuiFlexGroup gutterSize='s' responsive={false}>
                  <EuiFlexItem grow={false}>
                    <EuiButtonEmpty onClick={requestClose}>
                      {i18n.translate(
                        'wazuh.endpointsSummary.advancedOptions.cancel',
                        { defaultMessage: 'Cancel' },
                      )}
                    </EuiButtonEmpty>
                  </EuiFlexItem>
                  <EuiFlexItem grow={false}>
                    <EuiButton fill onClick={() => setIsOpen(false)}>
                      {i18n.translate(
                        'wazuh.endpointsSummary.advancedOptions.apply',
                        { defaultMessage: 'Apply' },
                      )}
                    </EuiButton>
                  </EuiFlexItem>
                </EuiFlexGroup>
              </EuiFlexItem>
            </EuiFlexGroup>
          </EuiFlyoutFooter>
        </EuiFlyout>
      ) : null}
      {isConfirmingClose ? (
        <EuiConfirmModal
          title={i18n.translate(
            'wazuh.endpointsSummary.advancedOptions.discardTitle',
            { defaultMessage: 'Discard the changes?' },
          )}
          onCancel={() => setIsConfirmingClose(false)}
          onConfirm={cancel}
          cancelButtonText={i18n.translate(
            'wazuh.endpointsSummary.advancedOptions.keepEditing',
            { defaultMessage: 'Keep editing' },
          )}
          confirmButtonText={i18n.translate(
            'wazuh.endpointsSummary.advancedOptions.discardChanges',
            { defaultMessage: 'Discard changes' },
          )}
          buttonColor='danger'
          defaultFocusedButton='cancel'
          data-test-subj='registerAgentAdvancedOptionsDiscardModal'
        >
          <p>
            {i18n.translate(
              'wazuh.endpointsSummary.advancedOptions.discardBody',
              {
                defaultMessage:
                  'The changes to the advanced options were not applied. If you close the flyout, they are lost.',
              },
            )}
          </p>
        </EuiConfirmModal>
      ) : null}
    </>
  );
};

export default AdvancedOptions;
