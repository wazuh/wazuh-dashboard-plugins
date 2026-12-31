import '@testing-library/jest-dom';
import React from 'react';
import { render, screen } from '@testing-library/react';
import { I18nProvider } from '@osd/i18n/react';
import { BehaviorSubject } from 'rxjs';
import { getCore } from '../../../../../kibana-services';
import {
  hasLocalfileBlock,
  UnclassifiedEventsWarning,
} from './unclassified-events-warning';

jest.mock('../../../../../kibana-services', () => ({ getCore: jest.fn() }));

const renderWarning = (apps: string[]) => {
  (getCore as jest.Mock).mockReturnValue({
    application: {
      applications$: new BehaviorSubject(new Map(apps.map(id => [id, { id }]))),
      getUrlForApp: (id: string) => `/app/${id}`,
    },
  });
  render(
    <I18nProvider>
      <UnclassifiedEventsWarning />
    </I18nProvider>,
  );
};

describe('hasLocalfileBlock', () => {
  it.each([
    ['a block', '<localfile></localfile>', true],
    ['a block with attributes', '<localfile os="linux"></localfile>', true],
    ['a block after a comment', '<!-- a --><localfile></localfile>', true],
    ['a commented block', '<!--\n<localfile></localfile>\n-->', false],
    ['a block in an unclosed comment', '<!-- <localfile></localfile>', false],
    ['another tag with the same start', '<localfiles></localfiles>', false],
    ['no block', '<agent_config></agent_config>', false],
  ])('checks %s', (_, content, expected) => {
    expect(hasLocalfileBlock(content)).toBe(expected);
  });
});

describe('UnclassifiedEventsWarning', () => {
  it('links to Ruleset management in a new tab', () => {
    renderWarning(['sa-integrations']);

    const link = screen.getByRole('link', {
      name: /Ruleset management > Overview/,
    });
    expect(link).toHaveAttribute('href', '/app/sa-integrations');
    expect(link).toHaveAttribute('target', '_blank');
  });

  it('names the page without a link when Ruleset management is missing', () => {
    renderWarning([]);

    expect(screen.queryByRole('link')).not.toBeInTheDocument();
    expect(
      screen.getByText(/Standard space in Ruleset management > Overview/),
    ).toBeInTheDocument();
  });
});
