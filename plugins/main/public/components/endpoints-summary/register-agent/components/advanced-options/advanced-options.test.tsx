import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import '@testing-library/jest-dom/extend-expect';
import AdvancedOptions from './advanced-options';
import { EnhancedFieldConfiguration } from '../../../../common/form/types';

const field = ({
  value = '',
  initialValue = '',
  error = null,
  disabled = false,
}: {
  value?: string;
  initialValue?: string;
  error?: string | null;
  disabled?: boolean;
} = {}): EnhancedFieldConfiguration => ({
  changed: value !== initialValue,
  value,
  currentValue: value,
  initialValue,
  error,
  disabled,
  type: 'text',
  onChange: jest.fn(),
  setInputRef: () => {},
  inputRef: null,
});

const renderSection = (
  props: Partial<React.ComponentProps<typeof AdvancedOptions>> = {},
) => {
  const allProps = {
    stepTitle: 'Server address',
    fields: [field()],
    inUse: [],
    ...props,
  };
  const result = render(
    <AdvancedOptions {...allProps}>
      <span>flyout content</span>
    </AdvancedOptions>,
  );
  return {
    ...result,
    rerenderWith: (
      next: Partial<React.ComponentProps<typeof AdvancedOptions>>,
    ) =>
      result.rerender(
        <AdvancedOptions {...allProps} {...next}>
          <span>flyout content</span>
        </AdvancedOptions>,
      ),
  };
};

const openButton = () =>
  screen.getByRole('button', { name: /^Advanced options$/ });
const content = () => screen.queryByText('flyout content');

describe('AdvancedOptions', () => {
  it('keeps the options out of the step until the button is clicked', () => {
    renderSection();
    expect(content()).not.toBeInTheDocument();
    expect(screen.queryByText('Customized')).not.toBeInTheDocument();

    fireEvent.click(openButton());
    expect(content()).toBeInTheDocument();
    expect(screen.getByText('Server address')).toBeInTheDocument();
  });

  /* A hidden value is still in effect, so the step says so. */
  it('lists the values in use and flags the step as customized', () => {
    renderSection({
      fields: [field({ value: '8443' })],
      inUse: ['Port: 8443'],
    });
    expect(screen.getByText('Customized')).toBeInTheDocument();
    expect(screen.getByText('Port: 8443')).toBeInTheDocument();
  });

  /* Reset to defaults goes back to the settings, so they are not an edit. */
  it('lists a value that comes from the settings without the flag', () => {
    renderSection({
      fields: [field({ value: '8443', initialValue: '8443' })],
      inUse: ['Port: 8443'],
    });
    expect(screen.getByText('Port: 8443')).toBeInTheDocument();
    expect(screen.queryByText('Customized')).not.toBeInTheDocument();
  });

  it('flags the step when a value outside the form fields was changed', () => {
    renderSection({
      state: { isCustomized: true, save: () => () => {}, reset: jest.fn() },
    });
    expect(screen.getByText('Customized')).toBeInTheDocument();
  });

  /* The commands stay blocked until the invalid value is fixed. */
  it('flags the step when one of the fields has an error', () => {
    renderSection({
      fields: [field({ value: '99999', error: 'The port is not valid.' })],
      inUse: ['Port: 99999'],
    });
    expect(screen.getByText('Has errors')).toBeInTheDocument();
    expect(screen.queryByText('Customized')).not.toBeInTheDocument();
  });

  it('keeps the changes and closes on Apply', () => {
    const port = field();
    renderSection({ fields: [port] });
    fireEvent.click(openButton());
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }));

    expect(content()).not.toBeInTheDocument();
    expect(port.onChange).not.toHaveBeenCalled();
  });

  it('puts back the values the fields had when it was opened on Cancel', () => {
    const port = field({ value: '1514' });
    const restoreState = jest.fn();
    const { rerenderWith } = renderSection({
      fields: [port],
      state: {
        isCustomized: false,
        save: () => restoreState,
        reset: jest.fn(),
      },
    });
    fireEvent.click(openButton());

    const editedPort = field({ value: '8443' });
    rerenderWith({
      fields: [editedPort],
      state: {
        isCustomized: false,
        save: () => restoreState,
        reset: jest.fn(),
      },
    });
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(screen.getByText('Discard the changes?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }));

    expect(content()).not.toBeInTheDocument();
    expect(editedPort.onChange).toHaveBeenCalledWith({
      target: { value: '1514', checked: '1514' },
    });
    expect(restoreState).toHaveBeenCalled();
  });

  it('closes without asking when nothing was changed', () => {
    renderSection();
    fireEvent.click(openButton());
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));

    expect(screen.queryByText('Discard the changes?')).not.toBeInTheDocument();
    expect(content()).not.toBeInTheDocument();
  });

  it('keeps the flyout and the edit when the operator keeps editing', () => {
    const { rerenderWith } = renderSection({ fields: [field()] });
    fireEvent.click(openButton());
    const editedPort = field({ value: '8443' });
    rerenderWith({ fields: [editedPort], inUse: ['Port: 8443'] });

    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    fireEvent.click(screen.getByRole('button', { name: 'Keep editing' }));

    expect(screen.queryByText('Discard the changes?')).not.toBeInTheDocument();
    expect(content()).toBeInTheDocument();
    expect(editedPort.onChange).not.toHaveBeenCalled();
  });

  it('resets the fields to the values the page started with', () => {
    const port = field({ value: '8443', initialValue: '1514' });
    const lockedPath = field({ value: '/x', initialValue: '', disabled: true });
    const resetState = jest.fn();
    renderSection({
      fields: [port, lockedPath],
      state: { isCustomized: false, save: () => () => {}, reset: resetState },
    });
    fireEvent.click(openButton());
    fireEvent.click(screen.getByRole('button', { name: 'Reset to defaults' }));

    expect(port.onChange).toHaveBeenCalledWith({
      target: { value: '1514', checked: '1514' },
    });
    expect(lockedPath.onChange).not.toHaveBeenCalled();
    expect(resetState).toHaveBeenCalled();
  });

  it('shows the notice at the top of the flyout', () => {
    renderSection({ notice: <p>A token was already generated.</p> });
    fireEvent.click(openButton());
    expect(
      screen.getByText('A token was already generated.'),
    ).toBeInTheDocument();
  });
});
