import React, { useMemo, useState } from 'react';
import {
  EuiConfirmModal,
  EuiFieldText,
  EuiFlexGroup,
  EuiFlexItem,
  EuiFormRow,
  EuiPageHeader,
  EuiPanel,
  EuiSpacer,
  EuiSteps,
  EuiTitle,
} from '@elastic/eui';
import { i18n } from '@osd/i18n';
import { isEqual } from 'lodash';
import { getToasts } from '../../../kibana-services';
import { useFindingFields } from '../hooks/use-finding-fields';
import {
  getRequestErrorMessage,
  RollbackError,
  saveAutomation,
} from '../services/automations-api';
import type {
  Automation,
  AutomationForm,
  AutomationsData,
  RuleOption,
} from '../types';
import {
  createEmptyForm,
  getOtherUsers,
  readResponseSettings,
} from '../utils/automation';
import { applyRecipe, type Recipe } from '../utils/recipes';
import { validateForm, type FormErrors } from '../utils/validation';
import { AboutResponseAutomations } from './about-response-automations';
import { ConditionsStep } from './conditions-step';
import { LocationStep } from './location-step';
import { RecipePicker } from './recipe-picker';
import { ResponseStep } from './response-step';
import { SummaryPanel } from './summary-panel';

interface AutomationEditorProps {
  data: AutomationsData;
  /** Automation to edit, or undefined to create one. */
  automation?: Automation;
  /** Existing response to connect to a new automation. */
  responseId?: string;
  rules: RuleOption[];
  loadingRules: boolean;
  availableCategories: string[];
  onSaved: () => void;
  onCancel: () => void;
}

const getInitialForm = (
  { responses }: AutomationsData,
  automation?: Automation,
  responseId?: string,
): AutomationForm => {
  if (automation?.form) {
    return automation.form;
  }
  const response = responses.find(({ id }) => id === responseId);
  return response
    ? {
        ...createEmptyForm(),
        responseSource: 'existing',
        existingResponseId: response.id,
      }
    : createEmptyForm();
};

/** Names that a new automation cannot take: the runs are found by the name of the response. */
const getTakenNames = (
  { automations, responses }: AutomationsData,
  automation?: Automation,
): string[] => {
  const ownResponseId = automation?.responses[0]?.id;
  return [
    ...automations.filter(({ id }) => id !== automation?.id).map(a => a.name),
    ...responses
      .filter(({ id }) => id !== ownResponseId)
      .map(({ config }) => config.name),
  ];
};

/** Steps in the order they are shown, to focus the first one with an error. */
const STEP_ERRORS: [string, (keyof FormErrors)[]][] = [
  ['responseAutomationsStepWhen', ['conditions', 'intervalSeconds']],
  [
    'responseAutomationsStepRun',
    ['executable', 'existingResponseId', 'timeoutSeconds'],
  ],
  ['responseAutomationsStepWhere', ['agentId']],
  ['responseAutomationsStepName', ['name']],
];

const focusFirstError = (errors: FormErrors) => {
  const step = STEP_ERRORS.find(([, keys]) => keys.some(key => errors[key]));
  const element = step && document.getElementById(step[0]);
  element?.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
  // The step, not its first field: a focused list opens and covers the error message.
  element?.focus({ preventScroll: true });
};

const StepContent = ({
  id,
  children,
}: {
  id: string;
  children: React.ReactNode;
}) => (
  <div id={id} tabIndex={-1} className='responseAutomations__step'>
    {children}
  </div>
);

const getSaveErrorMessage = (error: unknown): string => {
  if (error instanceof RollbackError) {
    return i18n.translate('wazuh.responseAutomations.editor.rollbackError', {
      defaultMessage:
        '{reason} The changes to the active response {name} could not be undone. Review it in the Active Responses app.',
      values: { reason: error.reason, name: error.responseName },
    });
  }
  const message = getRequestErrorMessage(error);
  return message.includes('maximum allowed active responses')
    ? i18n.translate('wazuh.responseAutomations.editor.limitError', {
        defaultMessage:
          'You reached the maximum number of active responses. Use an existing one in step 2, or ask an administrator to raise the plugins.notifications.max_active_responses setting of the indexer.',
      })
    : message;
};

const getSavedMessage = (
  { name, enabled }: AutomationForm,
  isEditing: boolean,
): string => {
  const values = { name: name.trim() };
  if (isEditing) {
    return i18n.translate('wazuh.responseAutomations.editor.saved', {
      defaultMessage: '{name} was saved',
      values,
    });
  }
  return enabled
    ? i18n.translate('wazuh.responseAutomations.editor.createdOn', {
        defaultMessage:
          '{name} is on. It reacts to the findings that arrive after its first check, in up to a minute.',
        values,
      })
    : i18n.translate('wazuh.responseAutomations.editor.createdOff', {
        defaultMessage: '{name} was created, turned off',
        values,
      });
};

export const AutomationEditor = ({
  data,
  automation,
  responseId,
  rules,
  loadingRules,
  availableCategories,
  onSaved,
  onCancel,
}: AutomationEditorProps) => {
  const isEditing = Boolean(automation);
  const [initialForm] = useState(() =>
    getInitialForm(data, automation, responseId),
  );
  const [form, setForm] = useState(initialForm);
  const [recipeId, setRecipeId] = useState<string>();
  /** Form as the page filled it in, to know if there is something to lose. */
  const [filledForm, setFilledForm] = useState(initialForm);
  const [recipeToConfirm, setRecipeToConfirm] = useState<Recipe | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveError, setSaveError] = useState<string | null>(null);
  const [confirmingCancel, setConfirmingCancel] = useState(false);
  const { others, getFieldType } = useFindingFields();

  const takenNames = useMemo(
    () => getTakenNames(data, automation),
    [data, automation],
  );
  const errors = validateForm(form, { takenNames, getFieldType });
  const shownErrors = showErrors ? errors : {};

  const linkedResponse = automation?.responses[0];
  const sharedWith =
    linkedResponse?.config && form.responseSource === 'own'
      ? getOtherUsers(linkedResponse.id, data.automations, automation?.id)
      : [];

  const existing =
    form.responseSource === 'existing'
      ? data.responses.find(({ id }) => id === form.existingResponseId)
      : undefined;
  let summaryForm = form;
  if (form.responseSource === 'existing') {
    summaryForm = {
      ...form,
      ...(existing
        ? readResponseSettings(existing.config)
        : { executable: '' }),
    };
  }

  const change = (changes: Partial<AutomationForm>) =>
    setForm(previous => ({ ...previous, ...changes }));

  const fillRecipe = (recipe: Recipe) => {
    const next = applyRecipe(recipe, rules);
    setForm(next);
    setFilledForm(next);
    setRecipeId(recipe.id);
    setShowErrors(false);
    setRecipeToConfirm(null);
  };
  const selectRecipe = (recipe: Recipe) =>
    isEqual(form, filledForm) ? fillRecipe(recipe) : setRecipeToConfirm(recipe);

  const save = async () => {
    setSaveError(null);
    if (Object.keys(errors).length) {
      setShowErrors(true);
      focusFirstError(errors);
      return;
    }
    setSaving(true);
    try {
      await saveAutomation(form, availableCategories, automation);
    } catch (error) {
      setSaveError(getSaveErrorMessage(error));
      setSaving(false);
      return;
    }
    getToasts().addSuccess(getSavedMessage(form, isEditing));
    onSaved();
  };

  const cancel = () =>
    isEqual(form, initialForm) ? onCancel() : setConfirmingCancel(true);

  const getStatus = (keys: (keyof FormErrors)[]) => {
    if (!keys.some(key => errors[key])) {
      return 'complete' as const;
    }
    return showErrors ? ('danger' as const) : ('incomplete' as const);
  };

  const steps = [
    {
      title: i18n.translate('wazuh.responseAutomations.editor.stepWhen', {
        defaultMessage: 'When a finding matches',
      }),
      status: getStatus(STEP_ERRORS[0][1]),
      children: (
        <StepContent id={STEP_ERRORS[0][0]}>
          <ConditionsStep
            form={form}
            errors={shownErrors}
            onChange={change}
            availableCategories={availableCategories}
            otherFields={others}
            getFieldType={getFieldType}
            rules={rules}
            loadingRules={loadingRules}
          />
        </StepContent>
      ),
    },
    {
      title: i18n.translate('wazuh.responseAutomations.editor.stepRun', {
        defaultMessage: 'Run this response',
      }),
      status: getStatus(STEP_ERRORS[1][1]),
      children: (
        <StepContent id={STEP_ERRORS[1][0]}>
          <ResponseStep
            // Starts over with a recipe, to show its time in the right unit.
            key={recipeId}
            form={form}
            errors={shownErrors}
            onChange={change}
            responses={data.responses}
            sharedWith={sharedWith}
            isEditing={isEditing}
          />
        </StepContent>
      ),
    },
    // An existing response already says where it runs.
    ...(form.responseSource === 'own'
      ? [
          {
            title: i18n.translate(
              'wazuh.responseAutomations.editor.stepWhere',
              {
                defaultMessage: 'On these agents',
              },
            ),
            status: getStatus(STEP_ERRORS[2][1]),
            children: (
              <StepContent id={STEP_ERRORS[2][0]}>
                <LocationStep
                  form={form}
                  errors={shownErrors}
                  onChange={change}
                />
              </StepContent>
            ),
          },
        ]
      : []),
    {
      title: i18n.translate('wazuh.responseAutomations.editor.stepName', {
        defaultMessage: 'Name it',
      }),
      status: getStatus(STEP_ERRORS[3][1]),
      children: (
        <StepContent id={STEP_ERRORS[3][0]}>
          <EuiFormRow
            fullWidth
            label={i18n.translate('wazuh.responseAutomations.editor.name', {
              defaultMessage: 'Name',
            })}
            isInvalid={Boolean(shownErrors.name)}
            error={shownErrors.name}
          >
            <EuiFieldText
              fullWidth
              compressed
              isInvalid={Boolean(shownErrors.name)}
              value={form.name}
              onChange={event => change({ name: event.target.value })}
              data-test-subj='responseAutomationsName'
            />
          </EuiFormRow>
          {form.responseSource === 'own' ? (
            <EuiFormRow
              fullWidth
              label={i18n.translate(
                'wazuh.responseAutomations.editor.description',
                { defaultMessage: 'Description (optional)' },
              )}
            >
              <EuiFieldText
                fullWidth
                compressed
                value={form.description}
                onChange={event => change({ description: event.target.value })}
                data-test-subj='responseAutomationsDescription'
              />
            </EuiFormRow>
          ) : null}
        </StepContent>
      ),
    },
  ];

  return (
    <>
      <EuiPageHeader
        pageTitle={
          isEditing
            ? i18n.translate('wazuh.responseAutomations.editor.editTitle', {
                defaultMessage: 'Edit {name}',
                values: { name: automation?.name },
              })
            : i18n.translate('wazuh.responseAutomations.editor.createTitle', {
                defaultMessage: 'Create response automation',
              })
        }
        rightSideItems={[<AboutResponseAutomations key='about' />]}
        bottomBorder
      />
      <EuiSpacer size='m' />
      {!isEditing && !responseId ? (
        <>
          <EuiTitle size='xs'>
            <h2>
              {i18n.translate('wazuh.responseAutomations.editor.recipes', {
                defaultMessage:
                  'Start from a common response, or fill in the steps',
              })}
            </h2>
          </EuiTitle>
          <EuiSpacer size='s' />
          <RecipePicker selectedId={recipeId} onSelect={selectRecipe} />
          <EuiSpacer size='m' />
        </>
      ) : null}
      <EuiFlexGroup alignItems='flexStart'>
        <EuiFlexItem grow={7}>
          <EuiPanel paddingSize='l' hasShadow={false}>
            <EuiSteps steps={steps} titleSize='xs' headingElement='h2' />
          </EuiPanel>
        </EuiFlexItem>
        <EuiFlexItem grow={3} className='responseAutomations__summaryColumn'>
          <SummaryPanel
            form={summaryForm}
            rules={rules}
            availableCategories={availableCategories}
            canPreview={!errors.conditions}
            isEditing={isEditing}
            isTurningOn={automation?.enabled === false && form.enabled}
            saving={saving}
            saveError={saveError}
            onChange={change}
            onSave={save}
            onCancel={cancel}
          />
        </EuiFlexItem>
      </EuiFlexGroup>
      {recipeToConfirm ? (
        <EuiConfirmModal
          title={i18n.translate(
            'wazuh.responseAutomations.editor.replaceTitle',
            {
              defaultMessage: 'Replace what you entered with "{recipe}"?',
              values: { recipe: recipeToConfirm.title },
            },
          )}
          confirmButtonText={i18n.translate(
            'wazuh.responseAutomations.editor.replace',
            { defaultMessage: 'Replace' },
          )}
          cancelButtonText={i18n.translate(
            'wazuh.responseAutomations.editor.keepForm',
            { defaultMessage: 'Keep my changes' },
          )}
          onConfirm={() => fillRecipe(recipeToConfirm)}
          onCancel={() => setRecipeToConfirm(null)}
        />
      ) : null}
      {confirmingCancel ? (
        <EuiConfirmModal
          title={i18n.translate(
            'wazuh.responseAutomations.editor.discardTitle',
            {
              defaultMessage: 'Discard your changes?',
            },
          )}
          buttonColor='danger'
          confirmButtonText={i18n.translate(
            'wazuh.responseAutomations.editor.discard',
            { defaultMessage: 'Discard' },
          )}
          cancelButtonText={i18n.translate(
            'wazuh.responseAutomations.editor.keepEditing',
            { defaultMessage: 'Keep editing' },
          )}
          onConfirm={onCancel}
          onCancel={() => setConfirmingCancel(false)}
        />
      ) : null}
    </>
  );
};
