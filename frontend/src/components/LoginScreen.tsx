import { useState, useEffect, type FormEvent } from 'react';
import { useApp } from '../state/AppContext';
import { errorMessage } from '../utils/errors';
import brandBannerImg from '../assets/vani-vyappar-banner.png';

export interface LoginScreenProps {
  initialMode?: 'login' | 'signup';
  onBackToLanding?: () => void;
}

export function LoginScreen({ initialMode = 'login', onBackToLanding }: LoginScreenProps = {}) {
  const { login, register } = useApp();
  const [mode, setMode] = useState<'login' | 'signup'>(initialMode);

  useEffect(() => {
    setMode(initialMode);
  }, [initialMode]);

  // Login form state
  const [identifier, setIdentifier] = useState('');
  const [pin, setPin] = useState('');

  // Signup form state
  const [fullName, setFullName] = useState('');
  const [shopType, setShopType] = useState('');
  const [shopName, setShopName] = useState('');
  const [email, setEmail] = useState('');
  const [signupPhone, setSignupPhone] = useState('');
  const [signupPin, setSignupPin] = useState('');

  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const shopTypePresets = [
    'Kirana shop',
    'Fruit & Vegetable shop',
    'General store',
    'Wholesale trader',
    'Provision store',
  ];

  async function handleLoginSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const enteredPin = pin.trim();
      await login(identifier.trim(), enteredPin);
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  async function handleSignupSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setBusy(true);

    try {
      // Persist shopkeeper profile
      const profile = {
        fullName: fullName.trim(),
        shopType: shopType.trim(),
        shopName: shopName.trim(),
        email: email.trim(),
        phone: signupPhone.trim(),
      };
      try {
        window.localStorage.setItem('vanivyappar.profile', JSON.stringify(profile));
        window.localStorage.setItem('vanivyappar.pin', signupPin.trim());
      } catch {
        // storage disabled fallback
      }

      // Create business + user on backend and sign in with returned tokens.
      await register({
        ...profile,
        pin: signupPin.trim(),
      });
    } catch (cause) {
      setError(errorMessage(cause));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-page">
      {/* Top Header Bar matching reference layout */}
      <header className="auth-topbar">
        <div className="auth-topbar-brand">
          <img src={brandBannerImg} alt="VaniVyappar" className="auth-brand-banner-img" />
        </div>

        <div className="auth-topbar-actions">
          {onBackToLanding ? (
            <button
              type="button"
              className="auth-topbar-btn auth-topbar-btn--back"
              onClick={onBackToLanding}
            >
              ← Back to welcome
            </button>
          ) : null}
          {mode === 'signup' ? (
            <button
              type="button"
              className="auth-topbar-btn"
              onClick={() => {
                setError(null);
                setMode('login');
              }}
            >
              ← Back to Login
            </button>
          ) : (
            <button
              type="button"
              className="auth-topbar-btn"
              onClick={() => {
                setError(null);
                setMode('signup');
              }}
            >
              Sign up →
            </button>
          )}
        </div>
      </header>

      {/* Main Canvas with Dark Green Background */}
      <main className="auth-main-canvas">
        <div className={`auth-card ${mode === 'signup' ? 'auth-card--signup' : 'auth-card--login'}`}>
          {mode === 'signup' ? (
            <>
              <h1 className="auth-card-title">Welcome to VaniVyappar</h1>
              <p className="auth-card-subtitle">Let's get started</p>

              <form aria-label="Sign up" onSubmit={handleSignupSubmit} className="auth-form-fields">
                {/* 1. What is your name? */}
                <div className="auth-field-group">
                  <label htmlFor="signup-name">What is your name?</label>
                  <input
                    id="signup-name"
                    name="fullName"
                    type="text"
                    placeholder="Enter your name"
                    value={fullName}
                    onChange={(event) => setFullName(event.target.value)}
                    required
                  />
                </div>

                {/* 2. Type of shop */}
                <div className="auth-field-group">
                  <label htmlFor="signup-type">
                    Type of shop <span className="auth-field-hint">(e.g. Kirana shop, Fruit shop, etc.)</span>
                  </label>
                  <input
                    id="signup-type"
                    name="shopType"
                    type="text"
                    placeholder="e.g. Kirana shop, Fruit shop"
                    value={shopType}
                    onChange={(event) => setShopType(event.target.value)}
                    required
                  />
                  <div className="auth-chip-presets" role="group" aria-label="Quick shop types">
                    {shopTypePresets.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        className={`auth-chip-btn ${shopType === preset ? 'auth-chip-btn--active' : ''}`}
                        onClick={() => setShopType(preset)}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                {/* 3. Name of shop */}
                <div className="auth-field-group">
                  <label htmlFor="signup-shop">Name of shop</label>
                  <input
                    id="signup-shop"
                    name="shopName"
                    type="text"
                    placeholder="Enter shop name (e.g. Shri Ganesh Kirana & General Store)"
                    value={shopName}
                    onChange={(event) => setShopName(event.target.value)}
                    required
                  />
                </div>

                {/* 4. Email */}
                <div className="auth-field-group">
                  <label htmlFor="signup-email">Email</label>
                  <input
                    id="signup-email"
                    name="email"
                    type="email"
                    placeholder="Enter your email"
                    value={email}
                    onChange={(event) => setEmail(event.target.value)}
                    required
                  />
                </div>

                {/* 5. Phone no */}
                <div className="auth-field-group">
                  <label htmlFor="signup-phone">Phone no</label>
                  <input
                    id="signup-phone"
                    name="phone"
                    type="tel"
                    inputMode="numeric"
                    placeholder="Enter mobile number"
                    value={signupPhone}
                    onChange={(event) => setSignupPhone(event.target.value)}
                    required
                  />
                </div>

                {/* 6. Set PIN */}
                <div className="auth-field-group">
                  <label htmlFor="signup-pin">Set PIN</label>
                  <input
                    id="signup-pin"
                    name="pin"
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    placeholder="Create 4-digit security PIN"
                    value={signupPin}
                    onChange={(event) => setSignupPin(event.target.value)}
                    required
                  />
                </div>

                {error ? (
                  <p className="alert" role="alert">
                    {error}
                  </p>
                ) : null}

                <button className="button button--primary auth-submit-btn" type="submit" disabled={busy}>
                  {busy ? 'Setting up your store…' : 'Create Account'}
                </button>
              </form>

              <div className="auth-footer-bar">
                <span>Already have an account? </span>
                <button
                  type="button"
                  className="auth-footer-link"
                  onClick={() => {
                    setError(null);
                    setMode('login');
                  }}
                >
                  Login
                </button>
              </div>
            </>
          ) : (
            <>
              <h1 className="auth-card-title">Sign in to your account</h1>
              <p className="auth-card-subtitle">Voice-first business operations. Review before every write.</p>

              <form aria-label="Login" onSubmit={handleLoginSubmit} className="auth-form-fields">
                <div className="auth-field-group">
                  <label htmlFor="login-identifier">Enter Email / Phone</label>
                  <input
                    id="login-identifier"
                    name="phone"
                    aria-label="Enter Email / Phone number"
                    type="text"
                    autoComplete="username"
                    placeholder="Enter your email or phone"
                    value={identifier}
                    onChange={(event) => setIdentifier(event.target.value)}
                    required
                  />
                </div>

                <div className="auth-field-group">
                  <label htmlFor="pin">PIN</label>
                  <input
                    id="pin"
                    name="pin"
                    type="password"
                    inputMode="numeric"
                    autoComplete="current-password"
                    placeholder="Enter your 4-digit PIN"
                    value={pin}
                    onChange={(event) => setPin(event.target.value)}
                    required
                  />
                </div>

                {error ? (
                  <p className="alert" role="alert">
                    {error}
                  </p>
                ) : null}

                <button className="button button--primary auth-submit-btn" type="submit" disabled={busy}>
                  {busy ? 'Signing in…' : 'Sign in'}
                </button>
              </form>

              <div className="auth-footer-bar">
                <span>Don't have an account? </span>
                <button
                  type="button"
                  className="auth-footer-link"
                  onClick={() => {
                    setError(null);
                    setMode('signup');
                  }}
                >
                  Let's get started
                </button>
              </div>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
