import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { OrdersPage } from '../pages/OrdersPage';
import { SimulationLabPage } from '../pages/SimulationLabPage';
import { LoginModal } from '../components/auth/LoginModal';
import { ToastProvider, useToast } from '../components/ui/ToastProvider';

const mockApproveOrder = vi.fn(async () => {});
const mockRejectOrder = vi.fn(async () => {});
const mockDeliverOrder = vi.fn(async () => {});
const mockLoginWithCredentials = vi.fn(async () => {});
const mockRefreshAll = vi.fn(async () => {});
const mockSetPage = vi.fn();

const mockSimulateDisaster = vi.fn(async () => ({ data: { zone: { name: 'Mock Flood' } } }));
const mockSimulateScenario = vi.fn(async () => ({ data: {} }));

vi.mock('../services/api', () => ({
  api: {
    simulateDisaster: () => mockSimulateDisaster(),
    simulateScenario: () => mockSimulateScenario(),
    simulateNeeds: vi.fn(async () => ({ data: { center: { name: 'Bellandur' } } })),
    simulateBlockRoad: vi.fn(async () => ({ data: {} })),
    simulateBreakdown: vi.fn(async () => ({ data: {} })),
  },
}));

vi.mock('../context/AppDataContext', () => ({
  useAppData: () => ({
    orders: [
      {
        _id: 'ord-1',
        orderNumber: 'ORD-2026-999',
        items: [{ item: 'Drinking Water (20L Can)', quantity: 100, unit: 'cans' }],
        supplierId: { _id: 's1', name: 'Koramangala Depot', type: 'warehouse', district: 'South', location: { type: 'Point', coordinates: [77.6, 12.9] } },
        destinationCenterId: { _id: 'c1', name: 'Ramanagara Camp', type: 'shelter', district: 'Ramanagara', location: { type: 'Point', coordinates: [77.2, 12.7] } },
        vehicleId: null,
        status: 'proposed',
        priority: 'critical',
        route: { geometry: { type: 'LineString', coordinates: [] }, distanceKm: 5, etaMin: 12, riskScore: 72, avoidedZones: [] },
        approvalRequired: true,
        approvedBy: null,
        decisionExplanation: {
          summary: 'Selected nearest depot with 100% water stock.',
          priorityScore: 94,
          provider: 'gemini',
          alternativesConsidered: [
            { supplierName: 'Alt Depot', routeDistanceKm: 18, riskScore: 85, matchScore: 60, rejectedReason: 'Flooded bridge' },
          ],
        },
        timeline: [{ status: 'proposed', time: new Date().toISOString(), note: 'Proposed by agent' }],
        createdBy: 'OrderCoordinatorAgent',
        createdAt: new Date().toISOString(),
      },
    ],
    centers: [
      {
        _id: 'c1',
        name: 'Bellandur Shelter',
        type: 'shelter',
        location: { type: 'Point', coordinates: [77.67, 12.93] },
        district: 'Bengaluru East',
        population: 1400,
        capacity: 1600,
        contactPerson: 'Arjun',
        needs: [],
      },
    ],
    approveOrder: mockApproveOrder,
    rejectOrder: mockRejectOrder,
    deliverOrder: mockDeliverOrder,
    loginWithCredentials: mockLoginWithCredentials,
    refreshAll: mockRefreshAll,
    setPage: mockSetPage,
  }),
}));

describe('Client Component Tests', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('OrdersPage renders Kanban columns, Explainable AI badge, and triggers approveOrder', async () => {
    render(<OrdersPage />);
    expect(screen.getByText('Relief Orders Board')).toBeInTheDocument();
    expect(screen.getByText('ORD-2026-999')).toBeInTheDocument();
    expect(screen.getByText(/Why this decision\?/)).toBeInTheDocument();

    const approveBtn = screen.getByRole('button', { name: 'Approve' });
    fireEvent.click(approveBtn);
    await waitFor(() => expect(mockApproveOrder).toHaveBeenCalledWith('ord-1'));
  });

  it('SimulationLabPage triggers flood and full scenario simulations', async () => {
    render(
      <ToastProvider>
        <SimulationLabPage />
      </ToastProvider>
    );
    expect(screen.getByText('Disaster Simulation Lab')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Trigger Flood/i }));
    await waitFor(() => expect(mockSimulateDisaster).toHaveBeenCalledTimes(1));

    fireEvent.click(screen.getByRole('button', { name: /Run Full Scenario/i }));
    await waitFor(() => expect(mockSimulateScenario).toHaveBeenCalledTimes(1));
  });

  it('LoginModal allows 1-click demo role sign-in', async () => {
    const onClose = vi.fn();
    render(
      <ToastProvider>
        <LoginModal open={true} onClose={onClose} />
      </ToastProvider>
    );

    expect(screen.getByText('Role-Based Command Sign-In')).toBeInTheDocument();
    fireEvent.click(screen.getByText('Admin'));
    await waitFor(() => expect(mockLoginWithCredentials).toHaveBeenCalledWith('admin@reliefgrid.org', 'admin123'));
  });

  it('ToastProvider displays alert notifications when pushed', async () => {
    function AlertTester() {
      const { pushToast } = useToast();
      return (
        <button onClick={() => pushToast({ title: 'CRITICAL FLOOD', description: 'Bellandur overflow', tone: 'error' })}>
          Trigger Alert
        </button>
      );
    }

    render(
      <ToastProvider>
        <AlertTester />
      </ToastProvider>
    );

    fireEvent.click(screen.getByText('Trigger Alert'));
    expect(await screen.findByText('CRITICAL FLOOD')).toBeInTheDocument();
    expect(screen.getByText('Bellandur overflow')).toBeInTheDocument();
  });
});

