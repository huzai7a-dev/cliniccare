import React from 'react';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import App from './App';
import { AuthProvider } from './context/AuthContext';
import { NotificationProvider } from './context/NotificationContext';

const collections = vi.hoisted(() => ({ inventory: [], appointments: [] }));
vi.mock('./hooks/useLocalDB', () => ({
  useLocalDB: key => ({
    data: key === 'cliniccare_inventory' ? collections.inventory :
      key === 'cliniccare_appointments' ? collections.appointments : []
  })
}));

const Location = () => <span data-testid="location">{useLocation().pathname}</span>;

const renderAt = path => render(
  <MemoryRouter initialEntries={[path]}>
    <AuthProvider>
      <NotificationProvider>
        <App />
        <Location />
      </NotificationProvider>
    </AuthProvider>
  </MemoryRouter>
);

beforeEach(() => {
  collections.inventory = [];
  collections.appointments = [];
  vi.mocked(localStorage.getItem).mockImplementation(key =>
    key === 'cliniccare_user' ? JSON.stringify({ id: 'demo', role: 'clinician' }) : null
  );
});

afterEach(cleanup);

describe('demo routes', () => {
  it('redirects hidden pages and disables their navigation', async () => {
    collections.inventory = [{ id: 'item', name: 'Expired item', quantity: 0, expiryDate: '2020-01-01' }];
    renderAt('/inventory');

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/dashboard'));
    expect(screen.getByRole('link', { name: 'Dashboard' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Patients' })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Appointments' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Inventory' })).toBeDisabled();
    expect(screen.getByText('Inventory Items')).toBeInTheDocument();
    const viewLink = screen.getAllByRole('link', { name: 'View' })[0];
    expect(viewLink).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(viewLink);
    expect(screen.getByTestId('location')).toHaveTextContent('/dashboard');
  });

  it('keeps appointment workflow actions visible but disabled', async () => {
    collections.appointments = [{
      id: 'appointment', datetime: `${new Date().toISOString().split('T')[0]}T10:00:00`, status: 'checked_in'
    }];
    renderAt('/appointments');

    const triageLink = await screen.findByRole('link', { name: /Triage/ });
    expect(triageLink).toHaveAttribute('aria-disabled', 'true');
    fireEvent.click(triageLink);
    expect(screen.getByTestId('location')).toHaveTextContent('/appointments');
  });

  it('redirects signup to the dashboard for a signed-in demo user', async () => {
    renderAt('/signup');

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/dashboard'));
    expect(screen.queryByText('Create Account')).not.toBeInTheDocument();
  });

  it('shows login without signup for an existing non-demo session', async () => {
    vi.mocked(localStorage.getItem).mockImplementation(key =>
      key === 'cliniccare_user' ? JSON.stringify({ id: 'old', role: 'admin' }) : null
    );
    renderAt('/signup');

    await waitFor(() => expect(screen.getByTestId('location')).toHaveTextContent('/login'));
    expect(screen.getByText('Username: demo, password: demo123. All data is stored locally in your browser.')).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Sign up' })).not.toBeInTheDocument();
  });
});
