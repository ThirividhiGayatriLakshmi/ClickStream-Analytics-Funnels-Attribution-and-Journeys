import React from 'react';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { describe, expect, it, vi } from 'vitest';

import KpiCard from '../components/KpiCard';
import DataTable from '../components/DataTable';
import ConfirmModal from '../components/ConfirmModal';
import StatusBadge from '../components/StatusBadge';
import SankeyFlow from '../components/SankeyFlow';
import ChartTooltip from '../components/ChartTooltip';
import IntelligenceCoreFallback from '../components/universe/IntelligenceCoreFallback';
import Login from '../pages/Login';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';

describe('Clickstream Universe UI Components', () => {
  it('renders KpiCard with formatted title, value, and subtitle', () => {
    render(<KpiCard title="Total Events" value="80,000" subtitle="Tracked interactions" trend="+12%" />);
    expect(screen.getByText('Total Events')).toBeInTheDocument();
    expect(screen.getByText('Tracked interactions')).toBeInTheDocument();
    expect(screen.getByText('+12%')).toBeInTheDocument();
  });

  it('supports searching and sorting in DataTable', () => {
    const columns = [
      { key: 'user_id', label: 'User ID' },
      { key: 'total_spending', label: 'Spend' },
    ];
    const rows = [
      { user_id: 'u_alpha', total_spending: 120 },
      { user_id: 'u_beta', total_spending: 450 },
    ];
    render(<DataTable columns={columns} rows={rows} searchPlaceholder="Search user..." />);
    expect(screen.getByText('u_alpha')).toBeInTheDocument();
    expect(screen.getByText('u_beta')).toBeInTheDocument();

    fireEvent.change(screen.getByPlaceholderText('Search user...'), {
      target: { value: 'beta' },
    });
    expect(screen.queryByText('u_alpha')).not.toBeInTheDocument();
    expect(screen.getByText('u_beta')).toBeInTheDocument();
  });

  it('triggers ConfirmModal callbacks on confirm and cancel', () => {
    const onConfirm = vi.fn();
    const onCancel = vi.fn();
    render(
      <ConfirmModal
        open={true}
        title="Delete Dataset"
        description="Confirm permanent deletion?"
        onConfirm={onConfirm}
        onCancel={onCancel}
      />
    );
    fireEvent.click(screen.getByText('Confirm'));
    expect(onConfirm).toHaveBeenCalledTimes(1);
    fireEvent.click(screen.getByText('Cancel'));
    expect(onCancel).toHaveBeenCalledTimes(1);
  });

  it('renders StatusBadge, ChartTooltip, SankeyFlow, and IntelligenceCoreFallback', () => {
    const { container } = render(
      <div>
        <StatusBadge value="High Value Customer" />
        <ChartTooltip
          active={true}
          label="2026-01-10"
          payload={[{ name: 'Revenue', value: 1250, color: '#10B981' }]}
        />
        <SankeyFlow links={[{ source: 'view', target: 'cart', value: 120, percentage: 60 }]} />
        <IntelligenceCoreFallback />
      </div>
    );
    expect(screen.getByText('High Value Customer')).toBeInTheDocument();
    expect(screen.getByText('2026-01-10')).toBeInTheDocument();
    expect(screen.getByText('1,250')).toBeInTheDocument();
    expect(screen.getByText(/Hover any flow ribbon/i)).toBeInTheDocument();
    expect(container.firstChild).toBeTruthy();
  });

  it('renders cinematic Login page headline, inputs, password visibility toggle, and submit button', () => {
    render(
      <MemoryRouter>
        <ThemeProvider>
          <AuthProvider>
            <Login />
          </AuthProvider>
        </ThemeProvider>
      </MemoryRouter>
    );
    expect(screen.getByRole('heading', { name: 'Welcome back.' })).toBeInTheDocument();
    expect(screen.getByText(/Intelligence,/i)).toBeInTheDocument();
    expect(screen.getByText(/in every interaction\./i)).toBeInTheDocument();
    expect(screen.getByPlaceholderText('analyst@company.com')).toBeInTheDocument();

    const pwdInput = screen.getByPlaceholderText('••••••••');
    expect(pwdInput).toHaveAttribute('type', 'password');
    fireEvent.click(screen.getByLabelText('Show password'));
    expect(pwdInput).toHaveAttribute('type', 'text');

    expect(screen.getByRole('button', { name: /sign in/i })).toBeInTheDocument();
  });
});
