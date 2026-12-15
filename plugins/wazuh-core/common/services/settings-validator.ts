import path from 'path';
import { i18n } from '@osd/i18n';
import { formatBytes } from './file-size';

/**
 * A file size limit as shown in a validation message: in the most meaningful unit, or in bytes.
 */
function fileSizeLimit(bytes: number, meaningfulUnit?: boolean): string {
  return meaningfulUnit
    ? formatBytes(bytes)
    : i18n.translate('wazuhCore.settings.validation.bytes', {
        defaultMessage: '{bytes} bytes',
        values: { bytes: String(bytes) },
      });
}

export class SettingsValidator {
  /**
   * Create a function that is a composition of the input validations
   * @param functions SettingsValidator functions to compose
   * @returns composed validation
   */
  static compose(...functions) {
    return function composedValidation(value) {
      for (const fn of functions) {
        const result = fn(value);
        if (typeof result === 'string' && result.length > 0) {
          return result;
        }
      }
    };
  }

  /**
   * Check the value is a string
   * @param value
   * @returns
   */
  static isString(value: unknown): string | undefined {
    return typeof value === 'string'
      ? undefined
      : i18n.translate('wazuhCore.settings.validation.notString', {
          defaultMessage: 'Value is not a string.',
        });
  }

  /**
   * Check the string has no spaces
   * @param value
   * @returns
   */
  static hasNoSpaces(value: string): string | undefined {
    return /^\S*$/.test(value)
      ? undefined
      : i18n.translate('wazuhCore.settings.validation.hasSpaces', {
          defaultMessage: 'No whitespaces allowed.',
        });
  }

  /**
   * Check the string has minimum characters
   * @param value
   * @returns
   */
  static hasMinimumCharacters(minChars: number) {
    return (value: string): string | undefined => {
      if (typeof value === 'string') {
        if (value.length < minChars) {
          return i18n.translate('wazuhCore.settings.validation.tooShort', {
            defaultMessage: 'Value must have at least {minChars} characters.',
            values: { minChars },
          });
        } else {
          return undefined;
        }
      }
    };
  }

  /**
   * Check the string has minimum characters
   * @param value
   * @returns
   */
  static hasMaximumCharacters(maxChars: number) {
    return (value: string): string | undefined => {
      if (typeof value === 'string') {
        if (value.length > maxChars) {
          return i18n.translate('wazuhCore.settings.validation.tooLong', {
            defaultMessage: 'Value must have at most {maxChars} characters.',
            values: { maxChars },
          });
        } else {
          return undefined;
        }
      }
    };
  }

  /**
   * Check the string has no empty
   * @param value
   * @returns
   */
  static isNotEmptyString(value: string): string | undefined {
    if (typeof value === 'string') {
      if (value.length === 0) {
        return i18n.translate('wazuhCore.settings.validation.empty', {
          defaultMessage: 'Value can not be empty.',
        });
      } else {
        return undefined;
      }
    }
  }

  /**
   * Check the number of string lines is limited
   * @param options
   * @returns
   */
  static multipleLinesString(
    options: { minRows?: number; maxRows?: number; maxLength?: number } = {},
  ) {
    return function (value: string) {
      const lines = value.split(/\r\n|\r|\n/).length;
      if (
        typeof options.maxLength !== 'undefined' &&
        value.split('\n').some(line => line.length > options.maxLength)
      ) {
        return i18n.translate('wazuhCore.settings.validation.lineTooLong', {
          defaultMessage:
            'The maximum length of a line is {maxLength} characters.',
          values: { maxLength: options.maxLength },
        });
      }
      if (typeof options.minRows !== 'undefined' && lines < options.minRows) {
        return i18n.translate('wazuhCore.settings.validation.tooFewLines', {
          defaultMessage: 'The string should have more or {minRows} line/s.',
          values: { minRows: options.minRows },
        });
      }
      if (typeof options.maxRows !== 'undefined' && lines > options.maxRows) {
        return i18n.translate('wazuhCore.settings.validation.tooManyLines', {
          defaultMessage:
            'The string should have less or equal to {maxRows} line/s.',
          values: { maxRows: options.maxRows },
        });
      }
    };
  }

  /**
   * Creates a function that checks the string does not contain some characters
   * @param invalidCharacters
   * @returns
   */
  static hasNotInvalidCharacters(...invalidCharacters: string[]) {
    return function (value: string): string | undefined {
      return invalidCharacters.some(invalidCharacter =>
        value.includes(invalidCharacter),
      )
        ? i18n.translate('wazuhCore.settings.validation.invalidCharacters', {
            defaultMessage:
              "It can't contain invalid characters: {characters}.",
            values: { characters: invalidCharacters.join(', ') },
          })
        : undefined;
    };
  }

  /**
   * Creates a function that checks the string does not start with a substring
   * @param invalidStartingCharacters
   * @returns
   */
  static noStartsWithString(...invalidStartingCharacters: string[]) {
    return function (value: string): string | undefined {
      return invalidStartingCharacters.some(invalidStartingCharacter =>
        value.startsWith(invalidStartingCharacter),
      )
        ? i18n.translate('wazuhCore.settings.validation.invalidStart', {
            defaultMessage: "It can't start with: {values}.",
            values: { values: invalidStartingCharacters.join(', ') },
          })
        : undefined;
    };
  }

  /**
   * Creates a function that checks the string is not equals to some values
   * @param invalidLiterals
   * @returns
   */
  static noLiteralString(...invalidLiterals: string[]) {
    return function (value: string): string | undefined {
      return invalidLiterals.some(invalidLiteral => value === invalidLiteral)
        ? i18n.translate('wazuhCore.settings.validation.invalidLiteral', {
            defaultMessage: "It can't be: {values}.",
            values: { values: invalidLiterals.join(', ') },
          })
        : undefined;
    };
  }

  /**
   * Check the value is a boolean
   * @param value
   * @returns
   */
  static isBoolean(value: string): string | undefined {
    return typeof value === 'boolean'
      ? undefined
      : i18n.translate('wazuhCore.settings.validation.notBoolean', {
          defaultMessage:
            'It should be a boolean. Allowed values: true or false.',
        });
  }

  /**
   * Check the value is a number
   * @param value
   * @returns
   */
  static isNumber(value: string): string | undefined {
    return typeof value === 'number'
      ? undefined
      : i18n.translate('wazuhCore.settings.validation.notNumber', {
          defaultMessage: 'Value is not a number.',
        });
  }

  /**
   * Check the value is a number between some optional limits
   * @param options
   * @returns
   */
  static number(
    options: { min?: number; max?: number; integer?: boolean } = {},
  ) {
    return function (value: number) {
      if (typeof value !== 'number') {
        return i18n.translate('wazuhCore.settings.validation.notNumber', {
          defaultMessage: 'Value is not a number.',
        });
      }

      if (options.integer && !Number.isInteger(Number(value))) {
        return i18n.translate('wazuhCore.settings.validation.notInteger', {
          defaultMessage: 'Number should be an integer.',
        });
      }

      if (typeof options.min !== 'undefined' && value < options.min) {
        return i18n.translate('wazuhCore.settings.validation.belowMinimum', {
          defaultMessage: 'Value should be greater or equal than {min}.',
          values: { min: options.min },
        });
      }
      if (typeof options.max !== 'undefined' && value > options.max) {
        return i18n.translate('wazuhCore.settings.validation.aboveMaximum', {
          defaultMessage: 'Value should be lower or equal than {max}.',
          values: { max: options.max },
        });
      }
    };
  }

  /**
   * Creates a function that checks if the value is a json
   * @param validateParsed Optional parameter to validate the parsed object
   * @returns
   */
  static json(validateParsed: (object: any) => string | undefined) {
    return function (value: string) {
      let jsonObject;
      // Try to parse the string as JSON
      try {
        jsonObject = JSON.parse(value);
      } catch (error) {
        return i18n.translate('wazuhCore.settings.validation.unparsable', {
          defaultMessage: "Value can't be parsed. There is some error.",
        });
      }

      return validateParsed ? validateParsed(jsonObject) : undefined;
    };
  }

  /**
   * Creates a function that checks if the value is a string as list
   * @param validateParsed Optional parameter to validate the parsed object
   * @returns
   */
  static listAsString(validateParsed: (object: any) => string | undefined) {
    return function (value: string) {
      let items;
      // Try to parse the string as JSON
      try {
        items = value.split(',').map(item => item.trim());
      } catch (error) {
        return i18n.translate('wazuhCore.settings.validation.unparsable', {
          defaultMessage: "Value can't be parsed. There is some error.",
        });
      }

      const validationErrors = items
        .map(item => (validateParsed ? validateParsed(item) : undefined))
        .filter(error => typeof error === 'string');

      return validationErrors.length > 0
        ? validationErrors.join(' ')
        : undefined;
    };
  }

  /**
   * Creates a function that checks is the value is an array and optionally validates each element
   * @param validationElement Optional function to validate each element of the array
   * @returns
   */
  static array(validationElement: (json: any) => string | undefined) {
    return function (value: unknown[]) {
      // Check the JSON is an array
      if (!Array.isArray(value)) {
        return i18n.translate('wazuhCore.settings.validation.notList', {
          defaultMessage: 'Value is not a valid list.',
        });
      }

      return validationElement
        ? value.reduce((accum, elementValue) => {
            if (accum) {
              return accum;
            }

            const resultValidationElement = validationElement(elementValue);
            if (resultValidationElement) {
              return resultValidationElement;
            }

            return accum;
          }, undefined)
        : undefined;
    };
  }

  /**
   * Creates a function that checks if the value is equal to list of values
   * @param literals Array of values to compare
   * @returns
   */
  static literal(literals: unknown[]) {
    return function (value: any): string | undefined {
      return literals.includes(value)
        ? undefined
        : i18n.translate('wazuhCore.settings.validation.notAllowedValue', {
            defaultMessage: 'Invalid value. Allowed values: {values}.',
            values: { values: literals.map(String).join(', ') },
          });
    };
  }

  // FilePicker
  static filePickerSupportedExtensions =
    (extensions: string[]) => (options: { name: string }) => {
      if (
        typeof options === 'undefined' ||
        typeof options.name === 'undefined'
      ) {
        return;
      }
      if (!extensions.includes(path.extname(options.name))) {
        return i18n.translate(
          'wazuhCore.settings.validation.invalidFileExtension',
          {
            defaultMessage:
              'File extension is invalid. Allowed file extensions: {extensions}.',
            values: { extensions: extensions.join(', ') },
          },
        );
      }
    };

  /**
   * filePickerFileSize
   * @param options
   */
  static filePickerFileSize =
    (options: {
      maxBytes?: number;
      minBytes?: number;
      meaningfulUnit?: boolean;
    }) =>
    (value: { size: number }) => {
      if (typeof value === 'undefined' || typeof value.size === 'undefined') {
        return;
      }
      if (
        typeof options.minBytes !== 'undefined' &&
        value.size <= options.minBytes
      ) {
        return i18n.translate('wazuhCore.settings.validation.fileTooSmall', {
          defaultMessage: 'File size should be greater or equal than {limit}.',
          values: {
            limit: fileSizeLimit(options.minBytes, options.meaningfulUnit),
          },
        });
      }
      if (
        typeof options.maxBytes !== 'undefined' &&
        value.size >= options.maxBytes
      ) {
        return i18n.translate('wazuhCore.settings.validation.fileTooLarge', {
          defaultMessage: 'File size should be lower or equal than {limit}.',
          values: {
            limit: fileSizeLimit(options.maxBytes, options.meaningfulUnit),
          },
        });
      }
    };

  //IPv4: This is a set of four numbers, for example, 192.158.1.38. Each number in the set can range from 0 to 255. Therefore, the full range of IP addresses goes from 0.0.0.0 to 255.255.255.255
  //IPv6: This is a set or eight hexadecimal expressions, each from 0000 to FFFF. 2001:0db8:85a3:0000:0000:8a2e:0370:7334

  // FQDN: Maximum of 63 characters per label.
  // Can only contain numbers, letters and hyphens (-)
  // Labels cannot begin or end with a hyphen
  // Currently supports multilingual characters, i.e. letters not included in the English alphabet: e.g. á é í ó ú ü ñ.
  // Minimum 3 labels
  // A label can contain only numbers

  // Hostname: Maximum of 63 characters per label. Same rules as FQDN apply.

  static serverAddressHostnameFQDNIPv4IPv6(value: string) {
    const isFQDNOrHostname =
      /^(?!-)(?!.*--)[a-zA-Z0-9áéíóúüñ-]{0,62}[a-zA-Z0-9áéíóúüñ](?:\.[a-zA-Z0-9áéíóúüñ-]{0,62}[a-zA-Z0-9áéíóúüñ]){0,}$/;
    const isIPv6 = /^(?:[0-9a-fA-F]{4}:){7}[0-9a-fA-F]{4}$/;

    if (
      value.length > 255 ||
      (value.length > 0 && !isFQDNOrHostname.test(value) && !isIPv6.test(value))
    ) {
      return i18n.translate(
        'wazuhCore.settings.validation.invalidServerAddress',
        {
          defaultMessage:
            'It should be a valid hostname, FQDN, IPv4 or uncompressed IPv6',
        },
      );
    }
    return undefined;
  }

  /**
   * Host component of the agent's `<manager><endpoint>` connection target.
   *
   * Wider than `serverAddressHostnameFQDNIPv4IPv6`, which predates the
   * endpoint grammar: IPv6 is accepted compressed as well as uncompressed, and
   * with or without the brackets the grammar requires, since an operator reads
   * an address off a console without them. A zone id may follow the address as
   * `%25<ifname>`, percent-encoded as the agent expects it.
   *
   * The endpoint is assembled elsewhere, so the brackets are added there rather
   * than demanded here -- an unbracketed IPv6 host would make the port
   * separator ambiguous and the agent rejects it.
   */
  static serverEndpointAddress(value: string): string | undefined {
    if (!value) {
      return undefined;
    }

    if (value.length > 255) {
      return i18n.translate(
        'wazuhCore.settings.validation.endpointAddressTooLong',
        {
          defaultMessage: 'It should be shorter than 256 characters.',
        },
      );
    }

    const isFQDNOrHostname =
      /^(?!-)(?!.*--)[a-zA-Z0-9áéíóúüñ-]{0,62}[a-zA-Z0-9áéíóúüñ](?:\.[a-zA-Z0-9áéíóúüñ-]{0,62}[a-zA-Z0-9áéíóúüñ]){0,}$/;

    /* Brackets are optional here and stripped before the address is checked;
    the zone id is split off with them, since it qualifies the address rather
    than forming part of it. */
    const bracketed = /^\[(.+)\]$/.exec(value);
    const host = bracketed ? bracketed[1] : value;
    const [address, zone, ...extraZones] = host.split('%25');

    if (
      extraZones.length > 0 ||
      (zone !== undefined && !/^[\w.-]+$/.test(zone))
    ) {
      return i18n.translate(
        'wazuhCore.settings.validation.endpointAddressZoneId',
        {
          defaultMessage:
            'It should carry at most one zone id, written as %25 followed by the interface name.',
        },
      );
    }

    if (SettingsValidator.isIPv6(address)) {
      return undefined;
    }

    /* A zone id only qualifies an IPv6 address, so anything else carrying one
    is malformed rather than merely unrecognized. */
    if (zone !== undefined) {
      return i18n.translate(
        'wazuhCore.settings.validation.endpointAddressZoneWithoutIpv6',
        {
          defaultMessage: 'A zone id can only follow an IPv6 address.',
        },
      );
    }

    if (bracketed) {
      return i18n.translate(
        'wazuhCore.settings.validation.endpointAddressBrackets',
        {
          defaultMessage: 'Brackets should only enclose an IPv6 address.',
        },
      );
    }

    if (!isFQDNOrHostname.test(address)) {
      return i18n.translate(
        'wazuhCore.settings.validation.invalidEndpointAddress',
        {
          defaultMessage:
            'It should be a valid hostname, FQDN, IPv4 or IPv6 address',
        },
      );
    }

    return undefined;
  }

  /**
   * Whether the value is an IPv6 address, compressed (`2001:db8::1`) or
   * written out in full. Anything with fewer than two colons is not one --
   * that keeps a bare hostname or an IPv4 address from reaching this check.
   */
  private static isIPv6(value: string): boolean {
    if ((value.match(/:/g) || []).length < 2) {
      return false;
    }

    const groups = value.split('::');

    if (groups.length > 2) {
      return false;
    }

    const parts = groups.flatMap(group => (group ? group.split(':') : []));

    if (parts.some(part => !/^[0-9a-fA-F]{1,4}$/.test(part))) {
      return false;
    }

    /* A compressed address stands for the groups it leaves out, so it must be
    shorter than the eight an explicit one spells in full. */
    return groups.length === 2 ? parts.length < 8 : parts.length === 8;
  }

  /**
   * Port component of the agent's `<manager><endpoint>` connection target.
   *
   * Optional: an empty value means the agent applies its own default
   * (`AGENT_ENDPOINT_DEFAULT_PORT`), so the component is left out of the
   * generated endpoint rather than written explicitly.
   *
   * A number is accepted as well as its text: YAML reads an unquoted port
   * forced through `uiSettings.overrides` as a number.
   */
  static serverEndpointPort(value: unknown): string | undefined {
    if (value === '' || value === undefined || value === null) {
      return undefined;
    }

    const text = typeof value === 'number' ? String(value) : value;

    if (typeof text !== 'string' || !/^\d+$/.test(text)) {
      return i18n.translate(
        'wazuhCore.settings.validation.endpointPortNotNumber',
        {
          defaultMessage: 'It should be a number.',
        },
      );
    }

    const port = Number(text);

    if (port < 1 || port > 65535) {
      return i18n.translate(
        'wazuhCore.settings.validation.endpointPortOutOfRange',
        {
          defaultMessage: 'It should be a port number between 1 and 65535.',
        },
      );
    }

    return undefined;
  }

  /**
   * Path prefix component of the agent's `<manager><endpoint>` connection
   * target, which must route identically on the manager's
   * `<remote><https><global_prefix>`. The grammar is the one both ends agreed
   * on: a restricted charset, no empty segments, and no relative segments.
   *
   * Optional: an empty value means the agent applies its own default
   * (`AGENT_ENDPOINT_DEFAULT_PATH`). A lone `/` is the explicit opt-out that
   * serves unprefixed paths, so it is accepted rather than treated as empty.
   */
  static serverEndpointPathPrefix(value: string): string | undefined {
    if (!value) {
      return undefined;
    }

    if (value.length > 128) {
      return i18n.translate(
        'wazuhCore.settings.validation.endpointPathTooLong',
        {
          defaultMessage: 'It should be shorter than 129 characters.',
        },
      );
    }

    if (!/^\/?[\w.\-/]*$/.test(value)) {
      return i18n.translate(
        'wazuhCore.settings.validation.endpointPathInvalidCharacters',
        {
          defaultMessage:
            'It should only contain letters, numbers, and the characters . _ - /',
        },
      );
    }

    const segments = value.split('/').filter(segment => segment !== '');

    if (segments.some(segment => segment === '.' || segment === '..')) {
      return i18n.translate(
        'wazuhCore.settings.validation.endpointPathRelativeSegment',
        {
          defaultMessage: 'It should not contain the segments . or ..',
        },
      );
    }

    if (/\/{2,}/.test(value)) {
      return i18n.translate(
        'wazuhCore.settings.validation.endpointPathEmptySegment',
        {
          defaultMessage: 'It should not contain empty segments.',
        },
      );
    }

    return undefined;
  }
}
