import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { act, render, screen, cleanup, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ChatBot from '../../components/ChatBot';

const { axiosMock, getTokenMock } = vi.hoisted(() => ({
  axiosMock: { post: vi.fn() },
  getTokenMock: vi.fn().mockResolvedValue('mock-token'),
}));

vi.mock('../../context/AppContext', () => ({
  useAppContext: () => ({
    user: { id: 'guest-1' },
    getToken: getTokenMock,
    axios: axiosMock,
    navigate: vi.fn(),
    selectedLanguage: 'es',
    formatPrice: (value) => `$${value}`,
  }),
}));

const openAndAsk = async (question) => {
  const user = userEvent.setup();
  render(<ChatBot />);
  await user.click(screen.getByRole('button', { name: 'Open AI concierge' }));
  await user.type(screen.getByLabelText('Ask the concierge a question'), question);
  await user.click(screen.getByRole('button', { name: 'Send message' }));
  return user;
};

describe('AI concierge drawer', () => {
  beforeEach(() => axiosMock.post.mockReset());
  afterEach(() => cleanup());

  it('sends only the question and locale, then upgrades the rule answer with the server reply', async () => {
    axiosMock.post.mockResolvedValue({
      data: { success: true, reply: 'Puede cancelar en Mis reservas.', source: 'ai', data: { stays: [] } },
    });

    await openAndAsk('can I get a refund?');

    expect(axiosMock.post).toHaveBeenCalledWith(
      '/api/chat/message',
      expect.objectContaining({ message: 'can I get a refund?', locale: 'es' }),
      expect.any(Object)
    );
    expect(await screen.findByText('Puede cancelar en Mis reservas.')).toBeInTheDocument();
  });

  it('keeps the instant rule answer when the AI endpoint is unavailable', async () => {
    axiosMock.post.mockResolvedValue({ data: { success: false, message: 'AI unavailable' } });
    await openAndAsk('can I get a refund?');

    expect(await screen.findByText(/live AI offline/i)).toBeInTheDocument();
  });

  it('offers a labelled log and an expandable trigger', async () => {
    const user = userEvent.setup();
    render(<ChatBot />);
    const trigger = screen.getByRole('button', { name: 'Open AI concierge' });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    await user.click(trigger);
    expect(screen.getByRole('log', { name: 'Concierge conversation' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close AI concierge' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('opens from the homepage concierge promo event', () => {
    render(<ChatBot />);
    expect(screen.queryByRole('log', { name: 'Concierge conversation' })).not.toBeInTheDocument();

    act(() => window.dispatchEvent(new Event('smartstayx:open-chat')));

    expect(screen.getByRole('log', { name: 'Concierge conversation' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Close AI concierge' })).toHaveAttribute('aria-expanded', 'true');
  });

  it('shows a fallback notice when voice input is unsupported in the browser', async () => {
    const user = userEvent.setup();
    render(<ChatBot />);
    await user.click(screen.getByRole('button', { name: 'Open AI concierge' }));
    await user.click(screen.getByRole('button', { name: 'Start voice input' }));

    expect(await screen.findByRole('status')).toHaveTextContent(/not supported/i);
  });

  it('handles microphone permission denial gracefully', async () => {
    const user = userEvent.setup();
    const instances = [];
    window.SpeechRecognition = class {
      constructor() {
        instances.push(this);
      }
      start() {
        this.onerror?.({ error: 'not-allowed' });
      }
      stop() {}
    };

    try {
      render(<ChatBot />);
      await user.click(screen.getByRole('button', { name: 'Open AI concierge' }));
      await user.click(screen.getByRole('button', { name: 'Start voice input' }));
      expect(await screen.findByRole('status')).toHaveTextContent(/permission denied/i);
    } finally {
      delete window.SpeechRecognition;
    }
  });
});
