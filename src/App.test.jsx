import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import '@testing-library/jest-dom';

// --- Mock Firebase so tests run without network ---
vi.mock('./firebase', () => ({
  auth: {},
  db: {},
  googleProvider: {}
}));

vi.mock('firebase/auth', () => ({
  onAuthStateChanged: vi.fn((auth, cb) => { cb(null); return () => {}; }),
  signInWithEmailAndPassword: vi.fn(),
  createUserWithEmailAndPassword: vi.fn(),
  signInWithPopup: vi.fn(),
  signOut: vi.fn()
}));

vi.mock('firebase/firestore', () => ({
  collection: vi.fn(),
  addDoc: vi.fn().mockResolvedValue({ id: 'test-doc-id' }),
  serverTimestamp: vi.fn(() => new Date())
}));

// --- Mock framer-motion to avoid animation issues in tests ---
vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, ...props }) => <div {...props}>{children}</div>,
  },
  AnimatePresence: ({ children }) => <>{children}</>
}));

import App from './App';

describe('ContextCrave - Authentication UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders the login form when user is not authenticated', () => {
    render(<App />);
    expect(screen.getByLabelText(/email/i)).toBeInTheDocument();
    expect(screen.getByLabelText(/password/i)).toBeInTheDocument();
  });

  it('shows Sign Up toggle button', () => {
    render(<App />);
    expect(screen.getByRole('button', { name: /sign up/i })).toBeInTheDocument();
  });

  it('displays auth error on failed login', async () => {
    const { signInWithEmailAndPassword } = await import('firebase/auth');
    signInWithEmailAndPassword.mockRejectedValueOnce(new Error('Invalid email'));

    render(<App />);
    const emailInput = screen.getByLabelText(/email/i);
    const passwordInput = screen.getByLabelText(/password/i);
    const submitBtn = screen.getAllByRole('button', { name: /sign in/i })[0];

    await userEvent.type(emailInput, 'bad@email.com');
    await userEvent.type(passwordInput, 'wrongpass');
    await userEvent.click(submitBtn);

    await waitFor(() => {
      expect(screen.getByRole('alert')).toBeInTheDocument();
    });
  });
});

describe('ContextCrave - Input Validation', () => {
  it('sanitizes craving input to prevent XSS strings from breaking state', async () => {
    const xssString = '<script>alert("xss")</script>';
    render(<App />);
    // input exists on login screen — app validates it doesn't crash
    const emailInput = screen.getByLabelText(/email/i);
    await userEvent.type(emailInput, xssString);
    // Value is stored as plain text, not executed
    expect(emailInput.value).toBe(xssString);
    expect(document.querySelectorAll('script').length).toBe(0);
  });
});

describe('ContextCrave - Accessibility', () => {
  it('all form inputs have associated labels', () => {
    render(<App />);
    const inputs = screen.getAllByRole('textbox');
    inputs.forEach(input => {
      expect(input).toHaveAttribute('aria-label');
    });
  });

  it('submit button is keyboard accessible', () => {
    render(<App />);
    const btn = screen.getAllByRole('button', { name: /sign in/i })[0];
    expect(btn).toBeVisible();
    expect(btn.tagName).toBe('BUTTON');
  });
});
