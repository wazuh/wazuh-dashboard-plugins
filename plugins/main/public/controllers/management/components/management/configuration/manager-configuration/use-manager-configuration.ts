import { useCallback, useEffect, useMemo, useState } from 'react';
import { get, isEqual, omit } from 'lodash';
import { fetchManagerConfiguration } from '../utils/wz-fetch';
import {
  getDefaultValue,
  getManagerOption,
  getSectionDefaults,
  validateManagerOption,
  type ManagerOption,
  type ManagerOptionErrors,
} from '../utils/manager-schema';
import {
  parseYaml,
  readYamlError,
  setYamlValue,
  type YamlPath,
  type YamlValue,
} from '../utils/yaml-document';
import type { EditorIssue } from '../utils/editor-issues';

interface Edit {
  path: YamlPath;
  value: YamlValue;
}

interface Draft {
  /** The file as the manager has it. */
  savedText: string;
  /** What the form edits: the saved file, or what the YAML editor holds. */
  baseText: string;
  /** What was changed with the form since `baseText`, by option name. */
  edits: Record<string, Edit>;
}

/** The controls that show the default as the value of an option that is not in
 * the file. In the others it can be typed, to have it written down. */
const CONTROLS_WITH_DEFAULT = ['switch', 'select', 'checkboxes'];

const EMPTY_DRAFT: Draft = { savedText: '', baseText: '', edits: {} };

const readOption = (data: Record<string, unknown>, path: YamlPath) =>
  // `option:` without a value is the same as not having it.
  (get(data, path as string[]) ?? undefined) as YamlValue;

/**
 * The edits are applied to the text they were made on, every time, instead of
 * one on top of the other: an option that goes through several values, or back
 * to the one it had, leaves no trace in the rest of the file.
 */
const applyEdits = ({ baseText, edits }: Draft) =>
  Object.values(edits).reduce((text, { path, value }) => {
    const withSection =
      value === undefined
        ? text
        : getSectionDefaults(path, parseYaml(text)).reduce(
            (current, added) => setYamlValue(current, added.path, added.value),
            text,
          );
    return setYamlValue(withSection, path, value);
  }, baseText);

/** An option of the form: its value and how it relates to the file. */
export interface ManagerField {
  option: ManagerOption;
  /** `undefined` when the option is not in the file. */
  value: YamlValue;
  defaultValue: YamlValue;
  savedValue: YamlValue;
  isChanged: boolean;
  errors?: ManagerOptionErrors;
}

export interface ManagerConfiguration {
  isLoading: boolean;
  loadError?: Error;
  /** The file with the pending changes. */
  text: string;
  hasChanges: boolean;
  /** Why the text can't be read as YAML. The form needs it to be `false`. */
  yamlError: false | EditorIssue;
  /** Only when there is no `yamlError`. */
  getField: (path: YamlPath) => ManagerField;
  setText: (text: string) => void;
  setValue: (path: YamlPath, value: YamlValue) => void;
  resetValue: (path: YamlPath) => void;
  reset: () => void;
  markAsSaved: (text: string) => void;
}

/**
 * The manager configuration file of a node and the changes made to it, which
 * the form and the YAML editor share.
 *
 * @param node Name of the node, or `false` while it is not known.
 * @param refreshTime Changes when the file has to be read again.
 */
export const useManagerConfiguration = (
  node: string | false,
  refreshTime: unknown,
): ManagerConfiguration => {
  const [draft, setDraft] = useState(EMPTY_DRAFT);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<Error>();

  useEffect(() => {
    // The answer for a node that is no longer selected is ignored.
    let isCurrent = true;

    const load = async (nodeName: string) => {
      try {
        const text = await fetchManagerConfiguration(nodeName);
        if (isCurrent) {
          setDraft({ savedText: text, baseText: text, edits: {} });
        }
      } catch (error) {
        if (isCurrent) {
          setLoadError(error as Error);
        }
      } finally {
        if (isCurrent) {
          setIsLoading(false);
        }
      }
    };

    setIsLoading(true);
    setLoadError(undefined);
    setDraft(EMPTY_DRAFT);
    if (node) {
      load(node);
    }

    return () => {
      isCurrent = false;
    };
  }, [node, refreshTime]);

  const text = useMemo(() => applyEdits(draft), [draft]);
  const yamlError = useMemo(() => readYamlError(text), [text]);
  const data = useMemo(
    () => (yamlError ? {} : parseYaml(text)),
    [text, yamlError],
  );
  const baseData = useMemo(
    () => (readYamlError(draft.baseText) ? {} : parseYaml(draft.baseText)),
    [draft.baseText],
  );
  const savedData = useMemo(
    () => (readYamlError(draft.savedText) ? {} : parseYaml(draft.savedText)),
    [draft.savedText],
  );

  const setEdit = useCallback(
    (path: YamlPath, value: YamlValue, isBaseValue: boolean) =>
      setDraft(current => {
        const name = getManagerOption(path).name;
        const edits = omit(current.edits, name);
        return {
          ...current,
          edits: isBaseValue ? edits : { ...edits, [name]: { path, value } },
        };
      }),
    [],
  );

  const setValue = useCallback(
    (path: YamlPath, value: YamlValue) => {
      const option = getManagerOption(path);
      const baseValue = readOption(baseData, path);
      const isBaseValue =
        isEqual(value, baseValue) ||
        // Back to the default the option had by not being in the file.
        (baseValue === undefined &&
          CONTROLS_WITH_DEFAULT.includes(option.control) &&
          isEqual(value, getDefaultValue(option, baseData)));
      setEdit(path, value, isBaseValue);
    },
    [baseData, setEdit],
  );

  const resetValue = useCallback(
    (path: YamlPath) => {
      const savedValue = readOption(savedData, path);
      setEdit(
        path,
        savedValue,
        isEqual(savedValue, readOption(baseData, path)),
      );
    },
    [baseData, savedData, setEdit],
  );

  const getField = useCallback(
    (path: YamlPath): ManagerField => {
      const option = getManagerOption(path);
      const value = readOption(data, path);
      const savedValue = readOption(savedData, path);
      const defaultValue = getDefaultValue(option, data);
      // An option that was only written down, with the value it already had by
      // default, is not a change (see `getSectionDefaults`).
      const hasSameEffect = isEqual(
        value ?? defaultValue,
        savedValue ?? getDefaultValue(option, savedData),
      );
      return {
        option,
        value,
        savedValue,
        defaultValue,
        isChanged:
          !isEqual(value, savedValue) &&
          (option.name in draft.edits || !hasSameEffect),
        errors: validateManagerOption(option, value),
      };
    },
    [data, savedData, draft.edits],
  );

  return {
    isLoading,
    loadError,
    text,
    hasChanges: text !== draft.savedText,
    yamlError,
    getField,
    setValue,
    setText: useCallback(
      (baseText: string) =>
        setDraft(({ savedText }) => ({ savedText, baseText, edits: {} })),
      [],
    ),
    resetValue,
    reset: useCallback(
      () =>
        setDraft(({ savedText }) => ({
          savedText,
          baseText: savedText,
          edits: {},
        })),
      [],
    ),
    markAsSaved: useCallback(
      (savedText: string) =>
        setDraft({ savedText, baseText: savedText, edits: {} }),
      [],
    ),
  };
};
