import { UseFormReturn } from '../../../../components/common/form/types';
import { WzRequest } from '../../../../react-services/wz-request';
import {
  tOperatingSystem,
  tOptionalParameters,
} from '../core/config/os-commands-definitions';
import { RegisterAgentData } from '../interfaces/types';

export const getGroups = async () => {
  const result = await WzRequest.apiReq('GET', '/groups', {});
  return result.data.data.affected_items.map(item => ({
    label: item.name,
    id: item.name,
  }));
};

export const getRegisterAgentFormValues = (form: UseFormReturn) => {
  // return the values form the formFields and the value property
  return Object.keys(form.fields).map(key => {
    return {
      name: key,
      value: form.fields[key].value,
    };
  });
};

/* Fields that are not deployment variables and must never reach the generated
command. The endpoint fields only parameterize the token the wizard mints, which
carries the manager address. Of the enrollment token step fields, three
parameterize the mint request and the fourth holds a token the operator already
had. The token the agent is installed with reaches the command as
`optionalParams.enrollmentToken`, whichever of the two paths produced it. */
const NON_COMMAND_FORM_FIELDS = [
  'serverAddress',
  'serverPort',
  'serverPath',
  'existingEnrollmentToken',
  'enrollmentTokenTtl',
  'enrollmentTokenMaxUses',
  'enrollmentTokenDescription',
];

export interface IParseRegisterFormValues {
  operatingSystem: {
    name: tOperatingSystem['name'] | '';
    architecture: tOperatingSystem['architecture'] | '';
  };
  // optionalParams is an object that their key is defined in tOptionalParameters and value must be string
  optionalParams: {
    [FIELD in tOptionalParameters]: any;
  };
}

export const parseRegisterAgentFormValues = (
  formValues: { name: keyof UseFormReturn['fields']; value: any }[],
  OSOptionsDefined: RegisterAgentData[],
  initialValues?: IParseRegisterFormValues,
) => {
  // return the values form the formFields and the value property
  const parsedForm =
    initialValues ||
    ({
      operatingSystem: {
        architecture: '',
        name: '',
      },
      optionalParams: {},
    } as IParseRegisterFormValues);

  formValues.forEach(field => {
    if (NON_COMMAND_FORM_FIELDS.includes(field.name as string)) {
      // Consumed by the token step, not by the install command.
    } else if (field.name === 'operatingSystemSelection') {
      // search the architecture defined in architecture array and get the os name defined in title array in the same index
      const operatingSystem = OSOptionsDefined.find(os =>
        os.architecture.includes(field.value),
      );
      if (operatingSystem) {
        parsedForm.operatingSystem = {
          name: operatingSystem.title,
          architecture: field.value,
        };
      }
    } else {
      if (field.name === 'agentGroups') {
        parsedForm.optionalParams[field.name as any] = field.value.map(
          item => item.id,
        );
      } else {
        parsedForm.optionalParams[field.name as any] = field.value;
      }
    }
  });

  return parsedForm;
};
