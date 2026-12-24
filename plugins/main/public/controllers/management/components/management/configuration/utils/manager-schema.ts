import { get, isEqual } from 'lodash';
import { i18n } from '@osd/i18n';
import managerSchema from '../../../../../../../common/schemas/wazuh-manager.schema.json';
import type { YamlPath, YamlValue } from './yaml-document';

type SchemaType = 'object' | 'array' | 'string' | 'integer' | 'boolean';

/** The part of JSON Schema (draft 4) the manager schema uses. */
interface SchemaNode {
  $ref?: string;
  allOf?: SchemaNode[];
  type?: SchemaType | SchemaType[];
  description?: string;
  default?: unknown;
  enum?: string[];
  minimum?: number;
  maximum?: number;
  minLength?: number;
  maxLength?: number;
  pattern?: string;
  items?: SchemaNode;
  minItems?: number;
  required?: string[];
  properties?: Record<string, SchemaNode>;
}

/** A schema node with its references resolved, and what they were. */
interface ResolvedNode extends SchemaNode {
  definition?: string;
}

/** The control an option is edited with. */
export type ManagerOptionControl =
  | 'text'
  | 'number'
  | 'switch'
  | 'select'
  | 'checkboxes'
  | 'list';

export interface ManagerOption {
  path: YamlPath;
  /** The name of the option as the documentation writes it: `auth.port`. */
  name: string;
  control: ManagerOptionControl;
  description?: string;
  /** Allowed values of a `select` or `checkboxes`. */
  choices: string[];
  /** It has to be in the file. */
  isRequired: boolean;
  node: ResolvedNode;
}

const { definitions } = managerSchema as unknown as {
  definitions: Record<string, SchemaNode>;
};

const resolveNode = (node: SchemaNode): ResolvedNode => {
  const references = [node, ...(node.allOf ?? [])].flatMap(({ $ref }) =>
    $ref ? $ref.replace('#/definitions/', '') : [],
  );
  // What the option says prevails over the definition it refers to.
  return references.reduceRight<ResolvedNode>(
    (resolved, name) => ({
      ...definitions[name],
      ...resolved,
      definition: name,
    }),
    { ...node },
  );
};

const hasType = (node: SchemaNode, type: SchemaType) =>
  Array.isArray(node.type) ? node.type.includes(type) : node.type === type;

const controlOf = (node: ResolvedNode): ManagerOptionControl => {
  if (hasType(node, 'array')) {
    return node.items?.enum ? 'checkboxes' : 'list';
  }
  if (node.enum) {
    return 'select';
  }
  if (hasType(node, 'boolean')) {
    return 'switch';
  }
  return hasType(node, 'string') ? 'text' : 'number';
};

/** The sections above an option, from the top level down, and the option. */
const schemaNodesTo = (path: YamlPath): ResolvedNode[] => {
  const nodes: ResolvedNode[] = [
    resolveNode(managerSchema as unknown as SchemaNode),
  ];
  for (const key of path) {
    const child = nodes.at(-1)?.properties?.[key];
    if (!child) {
      throw new Error(`Unknown manager option: ${path.join('.')}`);
    }
    nodes.push(resolveNode(child));
  }
  return nodes;
};

/** What the manager schema says about an option. */
export const getManagerOption = (path: YamlPath): ManagerOption => {
  const nodes = schemaNodesTo(path);
  const node = nodes.at(-1) as ResolvedNode;
  return {
    path,
    name: path.join('.'),
    control: controlOf(node),
    description: node.description,
    choices: node.enum ?? node.items?.enum ?? [],
    isRequired: Boolean(
      nodes.at(-2)?.required?.includes(path.at(-1) as string),
    ),
    node,
  };
};

/**
 * The value the manager uses for an option that is not in the file.
 *
 * A section can have its own default for when it is missing as a whole: without
 * `remote.legacy` the legacy listener is off, although `remote.legacy.enabled`
 * defaults to true once the section is there.
 */
export const getDefaultValue = (
  { path }: ManagerOption,
  data: Record<string, unknown>,
): YamlValue => {
  const nodes = schemaNodesTo(path);
  for (let depth = 1; depth < path.length; depth++) {
    const section = nodes[depth].default;
    const inSection = get(section, path.slice(depth) as string[]);
    if (
      inSection !== undefined &&
      get(data, path.slice(0, depth) as string[]) === undefined
    ) {
      return inSection;
    }
  }
  return nodes.at(-1)?.default as YamlValue;
};

/**
 * The options that have to be written together with one, so that adding its
 * section to the file doesn't change others. See `getDefaultValue`: a new
 * `remote.legacy` section would turn the legacy listener on.
 */
export const getSectionDefaults = (
  path: YamlPath,
  data: Record<string, unknown>,
): Array<{ path: YamlPath; value: YamlValue }> => {
  const nodes = schemaNodesTo(path);
  return path.slice(0, -1).flatMap((_key, index) => {
    const section = path.slice(0, index + 1);
    const defaults = nodes[index + 1].default;
    if (!defaults || get(data, section as string[]) !== undefined) {
      return [];
    }
    return Object.entries(defaults as Record<string, YamlValue>)
      .map(([key, value]) => ({ path: [...section, key], value }))
      .filter(({ path: added }) => !isEqual(added, path));
  });
};

/** Turn what was typed in a text control into the value for the file. */
export const toOptionValue = (
  { node }: ManagerOption,
  text: string,
  savedValue: YamlValue,
): YamlValue => {
  if (text === '') {
    return undefined;
  }
  const isNumber =
    hasType(node, 'integer') &&
    // Durations and sizes take both: `900` keeps the type it had in the file.
    (!hasType(node, 'string') || typeof savedValue === 'number');
  return isNumber && /^-?\d{1,15}$/.test(text) ? Number(text) : text;
};

const requiredMessage = () =>
  i18n.translate('wazuh.configuration.managerField.required', {
    defaultMessage: 'This setting is required',
  });

const integerMessage = ({ minimum, maximum }: SchemaNode) => {
  if (minimum !== undefined && maximum !== undefined) {
    return i18n.translate('wazuh.configuration.managerField.integerBetween', {
      defaultMessage: 'Enter a whole number from {minimum} to {maximum}',
      values: { minimum: String(minimum), maximum: String(maximum) },
    });
  }
  return i18n.translate('wazuh.configuration.managerField.integerAtLeast', {
    defaultMessage: 'Enter a whole number, {minimum} or more',
    values: { minimum: String(minimum ?? 0) },
  });
};

const durationMessage = (units: string, isZeroAllowed: boolean) =>
  isZeroAllowed
    ? i18n.translate('wazuh.configuration.managerField.duration', {
        defaultMessage:
          'Enter a time in seconds, or with a unit ({units}), such as 30s, 15m or 1d',
        values: { units },
      })
    : i18n.translate('wazuh.configuration.managerField.durationNotZero', {
        defaultMessage:
          'Enter a time longer than zero, in seconds or with a unit ({units}), such as 30s, 15m or 1d',
        values: { units },
      });

/** Why a value doesn't have the format of its definition. */
const formatMessage = (definition?: string) => {
  switch (definition) {
    case 'duration':
      return durationMessage('s, m, h, d, w', true);
    case 'duration_nonzero':
      return durationMessage('s, m, h, d, w', false);
    case 'duration_no_weeks':
      return durationMessage('s, m, h, d', true);
    case 'duration_no_weeks_nonzero':
      return durationMessage('s, m, h, d', false);
    case 'size':
      return i18n.translate('wazuh.configuration.managerField.size', {
        defaultMessage:
          'Enter a size in bytes, or with a unit (B, K, M or G), such as 10M',
      });
    case 'ip':
      return i18n.translate('wazuh.configuration.managerField.ip', {
        defaultMessage:
          'Enter an IPv4 or IPv6 address, without a prefix or a netmask',
      });
    case 'host':
      return i18n.translate('wazuh.configuration.managerField.host', {
        defaultMessage: 'Enter a host name or an IP address',
      });
    case 'url':
      return i18n.translate('wazuh.configuration.managerField.url', {
        defaultMessage:
          'Enter an http:// or https:// address, such as https://10.0.0.1:9200',
      });
    case 'tls13_ciphers':
      return i18n.translate('wazuh.configuration.managerField.ciphers', {
        defaultMessage:
          'Enter TLS 1.3 cipher suites separated by colons, such as TLS_AES_256_GCM_SHA384',
      });
    default:
      return i18n.translate('wazuh.configuration.managerField.format', {
        defaultMessage:
          'The format is not valid. The description of the setting says what it takes',
      });
  }
};

const validateText = (node: ResolvedNode, value: string) => {
  if (node.maxLength !== undefined && value.length > node.maxLength) {
    return i18n.translate('wazuh.configuration.managerField.maxLength', {
      defaultMessage:
        'Enter {maxLength, plural, one {# character} other {# characters}} at most',
      values: { maxLength: node.maxLength },
    });
  }
  return node.pattern && !new RegExp(node.pattern).test(value)
    ? formatMessage(node.definition)
    : undefined;
};

const isWithin = ({ minimum, maximum }: SchemaNode, value: number) =>
  Number.isInteger(value) &&
  (minimum === undefined || value >= minimum) &&
  (maximum === undefined || value <= maximum);

const validateScalar = (node: ResolvedNode, value: unknown) => {
  if (node.enum) {
    return node.enum.includes(value as string)
      ? undefined
      : i18n.translate('wazuh.configuration.managerField.notAChoice', {
          defaultMessage: 'Select one of the values of the list',
        });
  }
  if (hasType(node, 'boolean')) {
    return typeof value === 'boolean'
      ? undefined
      : i18n.translate('wazuh.configuration.managerField.boolean', {
          defaultMessage: 'The value must be true or false',
        });
  }
  if (typeof value === 'number' && hasType(node, 'integer')) {
    if (isWithin(node, value)) {
      return undefined;
    }
    return hasType(node, 'string')
      ? formatMessage(node.definition)
      : integerMessage(node);
  }
  if (typeof value === 'string' && hasType(node, 'string')) {
    return validateText(node, value);
  }
  return hasType(node, 'string')
    ? formatMessage(node.definition)
    : integerMessage(node);
};

export interface ManagerOptionErrors {
  /** What is wrong with the value as a whole. */
  message?: string;
  /** What is wrong with each item of a `list`, by position. */
  items: Array<string | undefined>;
}

/**
 * Check a value against the schema.
 *
 * @returns The errors, or `undefined` when the value is valid.
 */
export const validateManagerOption = (
  { node, control, isRequired }: ManagerOption,
  value: unknown,
): ManagerOptionErrors | undefined => {
  if (value === undefined || value === null) {
    return isRequired ? { message: requiredMessage(), items: [] } : undefined;
  }

  if (control !== 'list' && control !== 'checkboxes') {
    const message = validateScalar(node, value);
    return message ? { message, items: [] } : undefined;
  }

  if (!Array.isArray(value)) {
    return {
      message: i18n.translate('wazuh.configuration.managerField.notAList', {
        defaultMessage: 'The value must be a list',
      }),
      items: [],
    };
  }

  if (value.length < (node.minItems ?? 0)) {
    return {
      message: i18n.translate('wazuh.configuration.managerField.minItems', {
        defaultMessage: 'Select at least one value',
      }),
      items: [],
    };
  }

  const itemNode = resolveNode(node.items ?? {});
  const items = value.map((item, index) => {
    if (item === '') {
      return i18n.translate('wazuh.configuration.managerField.emptyItem', {
        defaultMessage: 'Enter a value or remove it',
      });
    }
    return value.indexOf(item) < index
      ? i18n.translate('wazuh.configuration.managerField.repeatedItem', {
          defaultMessage: 'This value is already in the list',
        })
      : validateScalar(itemNode, item);
  });
  return items.some(Boolean) ? { items } : undefined;
};
