import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import App from '../App';
import { LoginScreen } from '../components/LoginScreen';
import { AppProvider, useApp } from '../state/AppContext';
import * as api from '../services/api';

vi.mock('../services/api', async (importOriginal) => {
  const actual = await importOriginal<typeof import('../services/api')>();
  return { ...actual, login: vi.fn(), register: vi.fn() };
});

function AuthStatus() {
  const { auth } = useApp();
  return <output data-testid="auth-status">{auth.status}</output>;
}

function renderLoginScreen() {
  return render(
    <AppProvider>
      <LoginScreen />
      <AuthStatus />
    </AppProvider>,
  );
}

beforeEach(() => {
  vi.mocked(api.login).mockReset();
  vi.mocked(api.register).mockReset();
  window.localStorage.clear();
  window.sessionStorage.clear();
});

describe('Login & Signup flows', () => {
  it('signs in with email/phone and PIN and marks the session signed in', async () => {
    vi.mocked(api.login).mockResolvedValue({
      accessToken: 'access-1',
      refreshToken: 'refresh-1',
      businessId: 'biz-1',
    });
    const user = userEvent.setup();
    renderLoginScreen();

    expect(screen.getByTestId('auth-status')).toHaveTextContent('signedOut');
    expect(screen.getByLabelText(/enter email \/ phone/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/enter email \/ phone/i), '9999999999');
    await user.type(screen.getByLabelText(/pin/i), '1234');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => expect(api.login).toHaveBeenCalledWith('9999999999', '1234'));
    await waitFor(() => expect(screen.getByTestId('auth-status')).toHaveTextContent('signedIn'));
  });

  it('shows an error and stays signed out when login fails', async () => {
    vi.mocked(api.login).mockRejectedValue(new Error('Invalid PIN'));
    const user = userEvent.setup();
    renderLoginScreen();

    await user.type(screen.getByLabelText(/enter email \/ phone/i), '9999999999');
    await user.type(screen.getByLabelText(/pin/i), '0000');
    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid PIN');
    expect(screen.getByTestId('auth-status')).toHaveTextContent('signedOut');
  });

  it('allows full signup flow with shop details, name, email, phone, and PIN', async () => {
    vi.mocked(api.register).mockResolvedValue({
      accessToken: 'access-signup',
      refreshToken: 'refresh-signup',
      businessId: 'biz-signup',
    });
    const user = userEvent.setup();
    renderLoginScreen();

    // Switch to signup
    await user.click(screen.getByRole('button', { name: /let's get started/i }));

    // Verify Welcome header and "Let's get started"
    expect(screen.getByRole('heading', { name: /welcome to vanivyappar/i })).toBeInTheDocument();
    expect(screen.getByText(/let's get started/i)).toBeInTheDocument();

    // Verify all 6 fields in order
    const nameInput = screen.getByLabelText(/what is your name\?/i);
    const typeInput = screen.getByLabelText(/type of shop/i);
    const shopInput = screen.getByLabelText(/name of shop/i);
    const emailInput = screen.getByLabelText(/email/i);
    const phoneInput = screen.getByLabelText(/phone no/i);
    const pinInput = screen.getByLabelText(/set pin/i);

    expect(nameInput).toBeInTheDocument();
    expect(typeInput).toBeInTheDocument();
    expect(shopInput).toBeInTheDocument();
    expect(emailInput).toBeInTheDocument();
    expect(phoneInput).toBeInTheDocument();
    expect(pinInput).toBeInTheDocument();

    // Fill form
    await user.type(nameInput, 'Rajesh Gupta');
    // Click quick chip for shop type or type
    await user.click(screen.getByRole('button', { name: 'Kirana shop' }));
    expect(typeInput).toHaveValue('Kirana shop');

    await user.type(shopInput, 'Gupta Super Kirana');
    await user.type(emailInput, 'rajesh@guptakiranastore.com');
    await user.type(phoneInput, '9876543210');
    await user.type(pinInput, '4321');

    // Submit signup
    await user.click(screen.getByRole('button', { name: /^create account$/i }));

    await waitFor(() =>
      expect(api.register).toHaveBeenCalledWith({
        fullName: 'Rajesh Gupta',
        shopType: 'Kirana shop',
        shopName: 'Gupta Super Kirana',
        email: 'rajesh@guptakiranastore.com',
        phone: '9876543210',
        pin: '4321',
      }),
    );
    await waitFor(() => expect(screen.getByTestId('auth-status')).toHaveTextContent('signedIn'));
    expect(JSON.parse(window.localStorage.getItem('vanivyappar.profile') ?? '{}')).toMatchObject({
      fullName: 'Rajesh Gupta',
      shopName: 'Gupta Super Kirana',
    });
  });

  it('prompts for microphone permission upon landing on the voice screen', async () => {
    window.history.pushState({}, '', '/');
    window.localStorage.setItem('vanivyappar.accessToken', 'test-token');
    const user = userEvent.setup();
    render(<App />);

    // "/" opens Voice Assistant directly, so the prompt appears on entry.
    expect(await screen.findByRole('heading', { name: /voice assistant/i })).toBeInTheDocument();

    // Microphone permission modal appears
    expect(await screen.findByRole('dialog', { name: /allow microphone access/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /allow microphone access/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /not now/i })).toBeInTheDocument();

    // Dismiss modal
    await user.click(screen.getByRole('button', { name: /not now/i }));
    expect(screen.queryByRole('dialog', { name: /allow microphone access/i })).not.toBeInTheDocument();
  });
});
