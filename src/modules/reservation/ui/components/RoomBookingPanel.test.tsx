import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import RoomBookingPanel from './RoomBookingPanel';
import type { RoomListItem } from '../../../rooms/core/types/room.types';

const room: RoomListItem = {
  id: 5,
  name: 'Suite',
  slug: 'suite',
  description: 'Belle suite',
  pricePerNight: 100,
  maxGuests: 2,
  bedrooms: 1,
  bathrooms: 1,
  beds: 1,
  quantity: 1,
  size: 30,
  status: 'available',
  propertyId: 1,
  property: {
    id: 1,
    name: 'Hôtel',
    city: 'Paris',
    country: 'France',
    address: '1 rue Test',
    description: '',
    checkInTime: '15:00',
    checkOutTime: '11:00',
    propertyType: null,
  },
  roomTypeId: null,
  roomType: null,
  images: [],
  unavailableDates: [{ startDate: '2026-09-10', endDate: '2026-09-13' }],
};

const pricingExecute = vi.fn().mockResolvedValue(null);

vi.mock('../../../rooms/application/composition/room.composition', () => ({
  getGetRoomPricingPreviewUseCase: () => ({
    execute: pricingExecute,
  }),
}));

const addReservation = vi.fn().mockResolvedValue({ success: true });

vi.mock('../../../cart/ui/hooks/useCart', () => ({
  useCart: () => ({
    addReservation,
    updateItem: vi.fn(),
    cart: null,
    isLoading: false,
    refreshCart: vi.fn(),
    syncCart: vi.fn(),
    removeItem: vi.fn(),
    itemCount: 0,
  }),
}));

async function renderBookingPanel() {
  render(
    <MemoryRouter>
      <RoomBookingPanel room={room} returnPath="/rooms/5" />
    </MemoryRouter>,
  );

  // Laisse finir l’effet pricing (setPricingLoading / setPricingBreakdown).
  await waitFor(() => {
    expect(screen.queryByText(/calcul des taxes/i)).not.toBeInTheDocument();
  });
}

function selectDate(dateStr: string) {
  fireEvent.click(screen.getByTestId(`calendar-day-${dateStr}`));
}

describe('RoomBookingPanel', () => {
  beforeEach(() => {
    pricingExecute.mockClear();
    addReservation.mockClear();
  });

  it('affiche le calendrier et le bouton ajouter au panier', async () => {
    await renderBookingPanel();

    expect(screen.getByText('Sélectionnez vos dates')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /ajouter au panier/i })).toBeInTheDocument();
  });

  it('désactive les dates indisponibles et les départs en conflit', async () => {
    await renderBookingPanel();
    const yesterday = (new Date());
    yesterday.setDate(yesterday.getDate() - 1);

    expect(screen.getByTestId(`calendar-day-${yesterday.toLocaleDateString('en-Ca')}`)).toBeDisabled();

    selectDate((new Date).toLocaleDateString('en-Ca'));
    expect(screen.getByTestId(`calendar-day-${(new Date).toLocaleDateString('en-Ca')}`)).toBeDisabled();
    expect(screen.getByRole('button', { name: /ajouter au panier/i })).toBeDisabled();
  });

  it('ajoute au panier avec des dates disponibles', async () => {
    await renderBookingPanel();
    const today = new Date().toLocaleDateString('en-Ca');
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);

    selectDate(today);
    selectDate(tomorrow.toLocaleDateString('en-Ca'));

    await waitFor(() => {
      expect(screen.queryByText(/calcul des taxes/i)).not.toBeInTheDocument();
    });

    const submitBtn = screen.getByRole('button', { name: /ajouter au panier/i });
    expect(submitBtn).not.toBeDisabled();

    fireEvent.click(submitBtn);

    await waitFor(() => {
      expect(addReservation).toHaveBeenCalledWith({
        roomId: 5,
        startDate: today,
        endDate: tomorrow.toLocaleDateString('en-Ca'),
        guestCount: 1,
      });
    });

    expect(screen.getByText(/ajouté au panier/i)).toBeInTheDocument();
  });
});
