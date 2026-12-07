import React from 'react';
import { render } from '@testing-library/react';
import { MessageList } from './message-list';
import type { UiChatMessage } from './message-bubble';

// Records which message each MessageBubble render was for. Kept memoized like the real one, so a
// bubble renders again only when MessageList hands it a prop that is not the same as last time.
const mockRenders: string[] = [];
jest.mock('./message-bubble', () => {
  const ReactActual = jest.requireActual('react');
  return {
    MessageBubble: ReactActual.memo((props: { message: { id: string } }) => {
      mockRenders.push(props.message.id);
      return null;
    }),
  };
});

const noopResolveDiscoverUrl = () => Promise.resolve(null);
const noopResolveSecurityAnalyticsUrl = () => null;

function message(overrides: Partial<UiChatMessage>): UiChatMessage {
  return {
    id: 'm1',
    role: 'assistant',
    content: '',
    createdAt: 1,
    providerId: 'p1',
    ...overrides,
  };
}

describe('MessageList — Edit provider keeps the bubbles memoized', () => {
  it('re-renders only the streaming turn on a delta, even with a failed 401 turn and an editable provider', () => {
    const onEditProvider = jest.fn();
    const editableProviderIds = new Set(['p1']);
    const older = [
      message({ id: 'q1', role: 'user', content: 'any agents down?' }),
      message({
        id: 'a1',
        failureReason: 'Provider responded with HTTP 401: invalid key',
        failureStatus: 401,
      }),
      message({ id: 'q2', role: 'user', content: 'and findings?' }),
      message({ id: 'a2', content: 'Six today.' }),
      message({ id: 'q3', role: 'user', content: 'and now?' }),
    ];
    const props = {
      resolveDiscoverUrl: noopResolveDiscoverUrl,
      resolveSecurityAnalyticsUrl: noopResolveSecurityAnalyticsUrl,
      onEditProvider,
      editableProviderIds,
      settingsLocked: false,
    };
    const { rerender } = render(
      <MessageList
        {...props}
        messages={[
          ...older,
          message({ id: 'a3', content: 'Two', isStreaming: true }),
        ]}
      />,
    );
    mockRenders.length = 0;

    rerender(
      <MessageList
        {...props}
        messages={[
          ...older,
          message({ id: 'a3', content: 'Two agents', isStreaming: true }),
        ]}
      />,
    );

    expect(mockRenders).toEqual(['a3']);
  });
});
