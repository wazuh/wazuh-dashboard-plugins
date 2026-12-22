import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import { OsCard } from './os-card';

jest.mock('../../../../../../kibana-services', () => ({
  ...(jest.requireActual('../../../../../../kibana-services') as object),
  getHttp: jest.fn().mockReturnValue({
    basePath: {
      get: () => {
        return 'http://localhost:5601';
      },
      prepend: url => {
        return `http://localhost:5601${url}`;
      },
    },
  }),
  getCookies: jest.fn().mockReturnValue({
    set: () => {
      return true;
    },
    get: () => {
      return '{}';
    },
    remove: () => {
      return;
    },
  }),
  getUiSettings: jest.fn().mockReturnValue({
    get: () => {
      return true;
    },
  }),
}));

describe('OsCard', () => {
  test('lists one row per operating system', () => {
    render(<OsCard onChange={jest.fn()} />);

    expect(
      screen.getAllByTestId('card-title').map(title => title.textContent),
    ).toEqual(['Linux', 'Windows', 'macOS']);
  });

  test('marks the selected package and reports a new one', () => {
    const onChange = jest.fn();
    render(<OsCard onChange={onChange} value='DEB aarch64' />);

    expect(screen.getByRole('button', { name: 'DEB aarch64' })).toHaveAttribute(
      'aria-pressed',
      'true',
    );
    expect(screen.getByRole('button', { name: 'Intel' })).toHaveAttribute(
      'aria-pressed',
      'false',
    );

    fireEvent.click(screen.getByRole('button', { name: 'Intel' }));
    expect(onChange).toHaveBeenCalledWith({ target: { value: 'Intel' } });
  });

  test('links the supported operating systems instead of other packages', () => {
    render(<OsCard onChange={jest.fn()} />);

    expect(
      screen.queryByText(/For additional systems and architectures/),
    ).not.toBeInTheDocument();
    expect(
      screen.getByRole('link', { name: /Supported operating systems/ }),
    ).toHaveAttribute(
      'href',
      expect.stringMatching(
        /\/user-manual\/agent\/agent-enrollment\/requirements\.html#supported-operating-systems$/,
      ),
    );
  });
});
