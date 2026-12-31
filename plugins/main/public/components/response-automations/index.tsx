import React from 'react';
import { compose } from 'redux';
import { EuiPage, EuiPageBody } from '@elastic/eui';
import { withErrorBoundary, withGlobalBreadcrumb } from '../common/hocs';
import { responseAutomations } from '../../utils/applications';
import { ResponseAutomations } from './response-automations';

export const MainResponseAutomations = compose(
  withErrorBoundary,
  withGlobalBreadcrumb([{ text: responseAutomations.breadcrumbLabel }]),
)(() => (
  <EuiPage paddingSize='m'>
    <EuiPageBody>
      <ResponseAutomations />
    </EuiPageBody>
  </EuiPage>
));
