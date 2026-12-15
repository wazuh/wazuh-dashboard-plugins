import { UiSettingsParams } from 'opensearch-dashboards/public';
import { schema, Schema } from '@osd/config-schema';
import {
  NumberOptions,
  TypeOptions,
} from 'packages/osd-config-schema/target/types/types';
import {
  EConfigurationProviders,
  EpluginSettingType,
  SettingCategory,
  TPluginSetting,
  TPluginSettingOptionsObjectOf,
  TPluginSettingOptionsText,
} from './constants';

/**
 * Transform the plugin setting type to the schema type
 * @param type
 * @param validate
 * @returns
 */
const schemaMapper = (setting: TPluginSetting) => {
  if (!setting) {
    // ToDo: Create custom error and implement error handling
    throw new Error('Invalid setting');
  }

  const type = setting.type;
  const validate = setting.validate;
  let schemaConfig;
  const schemaDef = {
    validate: validate,
    ...(setting.defaultValue !== undefined
      ? { defaultValue: setting.defaultValue }
      : {}),
  } as TypeOptions<any>;

  switch (type) {
    case EpluginSettingType.objectOf: {
      if (!setting?.options?.objectOf) {
        // ToDo: Create custom error and implement error handling
        throw new Error('Invalid objectOf setting');
      }

      const options = setting?.options
        ?.objectOf as TPluginSettingOptionsObjectOf;
      const mappedSchema = {};

      const optionalFields = ['key', 'cert', 'ca'];

      for (const key of Object.keys(options)) {
        const fieldSetting = options[key] as TPluginSetting;
        const fieldSchema = schemaMapper(fieldSetting);
        if (
          optionalFields.includes(key) ||
          fieldSetting.defaultValue === '' ||
          fieldSetting.defaultValue === undefined
        ) {
          mappedSchema[key] = schema.maybe(fieldSchema);
        } else {
          mappedSchema[key] = fieldSchema;
        }
      }

      const innerSchema = schema.object(mappedSchema);

      schemaConfig = schema.recordOf(schema.string(), innerSchema);
      break;
    }

    case EpluginSettingType.text: {
      /* A union takes no `validate` of its own, so each alternative carries it. */
      const textOptions = setting.options as
        | Partial<TPluginSettingOptionsText>
        | undefined;
      schemaConfig = textOptions?.text?.acceptNumber
        ? schema.oneOf(
            [schema.string({ validate }), schema.number({ validate })],
            { defaultValue: setting.defaultValue },
          )
        : schema.string(schemaDef);
      break;
    }

    case EpluginSettingType.number: {
      // add options for min and max
      const numberOptions: NumberOptions = {
        ...schemaDef,
        min: setting?.options?.number?.min,
        max: setting?.options?.number?.max,
      };

      schemaConfig = schema.number(numberOptions);

      break;
    }

    case EpluginSettingType.editor: {
      schemaConfig = schema.arrayOf(schema.string(schemaDef));
      break;
    }

    case EpluginSettingType.switch: {
      schemaConfig = schema.boolean(schemaDef);
      break;
    }

    default: {
      schemaConfig = schema.string(schemaDef);
    }
  }

  return schemaConfig;
};

export const uiSettingsAdapter = (
  settings: Record<string, TPluginSetting>,
): Record<string, UiSettingsParams> => {
  const result: Record<string, UiSettingsParams> = {};

  for (const [key, setting] of Object.entries(settings)) {
    result[key] = {
      name: setting.title,
      value: setting.defaultValue,
      description: setting.description,
      // The advanced settings page capitalises the first letter and keeps the rest.
      category: [
        SettingCategory[setting.category].toLowerCase().replace(/_/gu, ' '),
      ],
      schema: schemaMapper(setting),
    };
  }

  return result;
};

export const configSettingsAdapter = (
  settings: Record<string, TPluginSetting>,
) => {
  const config = {};

  for (const [key, setting] of Object.entries(settings)) {
    config[key] = schemaMapper(setting);
  }

  return config as Schema;
};

export const getSettingsByType = (
  settings: Record<string, TPluginSetting>,
  type: EConfigurationProviders,
): Record<string, TPluginSetting> => {
  if (!settings || !type) {
    // ToDo: Create custom error and implement error handling
    throw new Error('Invalid settings or type');
  }

  const filteredSettings: Record<string, TPluginSetting> = {};

  for (const [key, setting] of Object.entries(settings)) {
    if (setting.source === type) {
      filteredSettings[key] = setting;
    }
  }

  return filteredSettings;
};

export const getUiSettingsDefinitions = (
  settings: Record<string, TPluginSetting>,
): Record<string, UiSettingsParams> => {
  const onlyUiSettings = getSettingsByType(
    settings,
    EConfigurationProviders.PLUGIN_UI_SETTINGS,
  );

  return uiSettingsAdapter(onlyUiSettings);
};

export const getConfigSettingsDefinitions = (
  settings: Record<string, TPluginSetting>,
) => {
  const onlyConfigSettings = getSettingsByType(
    settings,
    EConfigurationProviders.INITIALIZER_CONTEXT,
  );

  return configSettingsAdapter(onlyConfigSettings);
};
