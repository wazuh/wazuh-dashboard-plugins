import '@testing-library/jest-dom';
import React from 'react';
import { render, screen } from '@testing-library/react';
import { Provider } from 'react-redux';
import configureMockStore from 'redux-mock-store';
import WzGroupFilesTable from './group-files-table';

jest.mock('./utils/columns-files', () => ({
  __esModule: true,
  default: class {
    columns = [];
  },
}));

jest.mock('../../../../../react-services', () => ({
  WzRequest: { apiReq: jest.fn() },
}));

jest.mock('../../../../../components/common/tables', () => ({
  TableWzAPI: ({ extra }: { extra: React.ReactNode }) => <div>{extra}</div>,
}));

const store = configureMockStore()({
  groupsReducers: { itemDetail: { name: 'web-servers' } },
});

describe('WzGroupFilesTable', () => {
  it('shows how to add files to the opened group', () => {
    render(
      <Provider store={store}>
        <WzGroupFilesTable />
      </Provider>,
    );

    expect(
      screen.getByText('/etc/wazuh-manager/shared/web-servers'),
    ).toBeInTheDocument();
  });
});
