import React from 'react';
import { fireEvent, render, waitFor } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import { getListenerCertificateNames } from '../../../services/enrollment-tokens';
import { AddressComboBox, isLoopbackAddress } from './address-combo-box';

jest.mock('../../../services/enrollment-tokens', () => ({
  getListenerCertificateNames: jest.fn(),
}));

const getNames = getListenerCertificateNames as jest.Mock;

describe('AddressComboBox', () => {
  it('does not submit the surrounding form when a wildcard pattern is clicked', async () => {
    getNames.mockResolvedValue(['manager.example.com', '*.acme.example']);
    const onSubmit = jest.fn(event => event.preventDefault());

    render(
      <form onSubmit={onSubmit}>
        <AddressComboBox value='' onChange={jest.fn()} />
      </form>,
    );

    const chip = await waitFor(() => {
      const found = document.querySelector(
        '[data-test-subj="addressWildcardPattern"]',
      );

      expect(found).not.toBeNull();

      return found as HTMLElement;
    });

    expect(chip.getAttribute('type')).toBe('button');

    fireEvent.click(chip);

    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('tells to replace the wildcard and that the manager must be reachable', async () => {
    getNames.mockResolvedValue(['*.acme.example']);

    render(<AddressComboBox value='' onChange={jest.fn()} />);

    const help = await waitFor(() => {
      const found = document.querySelector(
        '[data-test-subj="addressWildcardPatternsHelp"]',
      );

      expect(found).not.toBeNull();

      return found as HTMLElement;
    });

    expect(help.textContent).toContain('Replace the * with the missing part');
    expect(help.textContent).toContain('reachable from the agents');
  });

  it('neither takes edits nor offers the patterns while disabled', async () => {
    getNames.mockResolvedValue(['manager.example.com', '*.acme.example']);

    render(
      <AddressComboBox
        value='manager.example.com'
        onChange={jest.fn()}
        disabled
      />,
    );

    await waitFor(() => expect(getNames).toHaveBeenCalled());
    expect(
      document.querySelector('[data-test-subj="enrollmentTokenAddress"] input'),
    ).toBeDisabled();
    expect(
      document.querySelector('[data-test-subj="addressWildcardPatterns"]'),
    ).toBeNull();
  });

  it('shows the help before the wildcard patterns', async () => {
    getNames.mockResolvedValue(['*.acme.example']);

    render(
      <AddressComboBox
        value=''
        onChange={jest.fn()}
        help={<span data-test-subj='addressHelp'>Help</span>}
      />,
    );

    const patterns = await waitFor(() => {
      const found = document.querySelector(
        '[data-test-subj="addressWildcardPatternsHelp"]',
      );

      expect(found).not.toBeNull();

      return found as HTMLElement;
    });
    const help = document.querySelector('[data-test-subj="addressHelp"]');

    expect(
      help?.compareDocumentPosition(patterns) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('tells the loopback names apart', () => {
    expect(
      [
        'localhost',
        'LOCALHOST',
        'localhost.',
        'localhost.localdomain',
        '127.0.0.1',
        '127.1.2.3',
        '::1',
        '[::1]',
        '0:0:0:0:0:0:0:1',
        '::ffff:127.0.0.1',
      ].every(isLoopbackAddress),
    ).toBe(true);
    expect(
      [
        'manager.example.com',
        '172.31.28.145',
        'localhost.example.com',
        '::11',
        '2001:db8::1',
      ].some(isLoopbackAddress),
    ).toBe(false);
  });

  it('does not offer the loopback names and labels the others', async () => {
    getNames.mockResolvedValue([
      'server',
      '172.31.28.145',
      'localhost',
      '127.0.0.1',
      '::1',
    ]);
    const onNamesLoaded = jest.fn();

    render(
      <AddressComboBox
        value=''
        onChange={jest.fn()}
        onNamesLoaded={onNamesLoaded}
      />,
    );

    await waitFor(() =>
      expect(
        document.querySelector('[data-test-subj="addressLoopbackHelp"]'),
      ).not.toBeNull(),
    );
    fireEvent.click(
      document.querySelector(
        '[data-test-subj="comboBoxToggleListButton"]',
      ) as HTMLElement,
    );

    const options = await waitFor(() => {
      const found = Array.from(
        document.querySelectorAll('.euiFilterSelectItem'),
      ).map(option => option.textContent);

      expect(found).toHaveLength(2);

      return found;
    });

    expect(options).toEqual(['serverDNS name', '172.31.28.145IP address']);
    /* The certificate check still compares against every name. */
    expect(onNamesLoaded).toHaveBeenCalledWith(
      expect.arrayContaining(['localhost', '127.0.0.1', '::1']),
    );
  });

  it('names the loopback names it left out', async () => {
    getNames.mockResolvedValue(['server', 'localhost', '::1']);

    render(<AddressComboBox value='' onChange={jest.fn()} />);

    await waitFor(() =>
      expect(
        document.querySelector('[data-test-subj="addressLoopbackHelp"]')
          ?.textContent,
      ).toContain('(localhost, ::1)'),
    );
  });

  it('reports no names when a manager node did not answer', async () => {
    getNames.mockImplementation((onIncomplete?: () => void) => {
      onIncomplete?.();

      return Promise.resolve(['worker.example.com']);
    });
    const onNamesLoaded = jest.fn();

    render(
      <AddressComboBox
        value=''
        onChange={jest.fn()}
        onNamesLoaded={onNamesLoaded}
      />,
    );

    await waitFor(() => expect(onNamesLoaded).toHaveBeenCalled());
    expect(onNamesLoaded).toHaveBeenLastCalledWith([]);
  });
});
