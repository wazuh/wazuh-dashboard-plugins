import { i18n } from '@osd/i18n';
import { FIELD_RULE_ID, FIELD_SEVERITY } from '../constants';
import type { AutomationForm, RuleOption } from '../types';
import { createEmptyForm } from './automation';

export interface Recipe {
  id: string;
  icon: string;
  title: string;
  description: string;
  /** The executable is not part of the agent: the user has to provide it. */
  needsScript: boolean;
  /** Titles of the rules that start it. They are looked up, as their ids are not known here. */
  ruleTitles: string[];
  form: Partial<AutomationForm>;
}

/** Use cases of the documentation of active response. */
export const RECIPES: Recipe[] = [
  {
    id: 'web-attack',
    icon: 'globe',
    title: i18n.translate('wazuh.responseAutomations.recipes.webAttack.title', {
      defaultMessage: 'Block web attackers',
    }),
    description: i18n.translate(
      'wazuh.responseAutomations.recipes.webAttack.description',
      {
        defaultMessage:
          'Block an IP address that sends SQL injection or cross-site scripting requests.',
      },
    ),
    needsScript: false,
    ruleTitles: [
      'SQL injection strings in URI',
      'Cross site scripting strings',
    ],
    form: {
      name: i18n.translate('wazuh.responseAutomations.recipes.webAttack.name', {
        defaultMessage: 'Block web attackers',
      }),
      executable: 'block-ip',
      revert: true,
      timeoutSeconds: 3600,
    },
  },
  {
    id: 'brute-force',
    icon: 'lock',
    title: i18n.translate(
      'wazuh.responseAutomations.recipes.bruteForce.title',
      { defaultMessage: 'Stop password guessing' },
    ),
    description: i18n.translate(
      'wazuh.responseAutomations.recipes.bruteForce.description',
      {
        defaultMessage: 'Block an IP address that fails to log in repeatedly.',
      },
    ),
    needsScript: false,
    ruleTitles: ['Excessive login failures detected'],
    form: {
      name: i18n.translate(
        'wazuh.responseAutomations.recipes.bruteForce.name',
        {
          defaultMessage: 'Stop password guessing',
        },
      ),
      executable: 'block-ip',
      revert: true,
      timeoutSeconds: 600,
    },
  },
  {
    id: 'disable-account',
    icon: 'user',
    title: i18n.translate(
      'wazuh.responseAutomations.recipes.disableAccount.title',
      { defaultMessage: 'Lock an account under attack' },
    ),
    description: i18n.translate(
      'wazuh.responseAutomations.recipes.disableAccount.description',
      {
        defaultMessage:
          'Disable a user account after too many failed logins, for a while.',
      },
    ),
    needsScript: false,
    ruleTitles: ['Excessive login failures detected'],
    form: {
      name: i18n.translate(
        'wazuh.responseAutomations.recipes.disableAccount.name',
        { defaultMessage: 'Lock an account under attack' },
      ),
      executable: 'disable-account',
      revert: true,
      timeoutSeconds: 1800,
    },
  },
  {
    id: 'malicious-file',
    icon: 'document',
    title: i18n.translate(
      'wazuh.responseAutomations.recipes.maliciousFile.title',
      { defaultMessage: 'Remove malicious files' },
    ),
    description: i18n.translate(
      'wazuh.responseAutomations.recipes.maliciousFile.description',
      {
        defaultMessage:
          'Delete a file whose hash is a known indicator of compromise.',
      },
    ),
    needsScript: true,
    ruleTitles: ['Malicious hash detected'],
    form: {
      name: i18n.translate(
        'wazuh.responseAutomations.recipes.maliciousFile.name',
        { defaultMessage: 'Remove malicious files' },
      ),
      executable: 'remove-file',
      revert: false,
    },
  },
  {
    id: 'isolate',
    icon: 'offline',
    title: i18n.translate('wazuh.responseAutomations.recipes.isolate.title', {
      defaultMessage: 'Isolate an endpoint',
    }),
    description: i18n.translate(
      'wazuh.responseAutomations.recipes.isolate.description',
      {
        defaultMessage:
          'Cut the network of an endpoint with a critical finding.',
      },
    ),
    needsScript: true,
    ruleTitles: [],
    form: {
      name: i18n.translate('wazuh.responseAutomations.recipes.isolate.name', {
        defaultMessage: 'Isolate an endpoint',
      }),
      conditions: [
        { field: FIELD_SEVERITY, operator: 'is', values: ['critical'] },
      ],
      executable: 'quarantine',
      revert: true,
      timeoutSeconds: 3600,
    },
  },
];

/** Form of a recipe. A rule that this ruleset does not have is left for the user to choose. */
export const applyRecipe = (
  recipe: Recipe,
  rules: RuleOption[],
): AutomationForm => {
  const ruleIds = recipe.ruleTitles
    .map(title => rules.find(rule => rule.title === title)?.id)
    .filter((id): id is string => Boolean(id));
  return {
    ...createEmptyForm(),
    ...(recipe.ruleTitles.length
      ? {
          conditions: [
            { field: FIELD_RULE_ID, operator: 'is', values: ruleIds },
          ],
        }
      : {}),
    ...recipe.form,
  };
};
