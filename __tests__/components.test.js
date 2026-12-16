import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import RoomCard from '@/components/RoomCard';
import RoomModal from '@/components/RoomModal';
import DashboardPage from '@/app/page';

describe('RoomCard component', () => {
  test('displays room number, status, cleaner, and triggers onSelect', () => {
    const mockRoom = {
      id: '1',
      roomNumber: '101',
      status: 'occupied',
      guestName: 'Alice',
      assignedCleaner: { name: 'Maria Garcia' },
      tasks: [{ id: 't1', title: 'Extra towels', status: 'pending' }],
    };
    const onSelect = jest.fn();

    render(<RoomCard room={mockRoom} onSelect={onSelect} />);

    expect(screen.getByText('Room 101')).toBeInTheDocument();
    expect(screen.getByText('occupied')).toBeInTheDocument();
    expect(screen.getByText('Maria Garcia')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button'));
    expect(onSelect).toHaveBeenCalledWith(mockRoom);
  });
});

describe('RoomModal component', () => {
  test('checkout button triggers POST /api/rooms/[id]/checkout', async () => {
    global.fetch = jest.fn().mockResolvedValue({
      ok: true,
      json: async () => ({ message: 'Room 101 checked out' }),
    });

    const mockRoom = {
      id: 'room-1',
      roomNumber: '101',
      status: 'occupied',
      guestName: 'Alice',
      updatedAt: new Date().toISOString(),
      tasks: [],
    };
    const onActionSuccess = jest.fn();

    render(
      <RoomModal
        room={mockRoom}
        cleaners={[]}
        onClose={jest.fn()}
        onActionSuccess={onActionSuccess}
      />
    );

    fireEvent.click(screen.getByText('Check Out Guest'));

    await waitFor(() => {
      expect(global.fetch).toHaveBeenCalledWith('/api/rooms/room-1/checkout', {
        method: 'POST',
      });
      expect(onActionSuccess).toHaveBeenCalledWith('room-1');
    });
  });
});

describe('DashboardPage component', () => {
  test('shows loading state and then renders grouped rooms and pending requests', async () => {
    global.fetch = jest.fn((url) => {
      if (url === '/api/rooms') {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            rooms: [
              { id: '1', roomNumber: '101', status: 'occupied', tasks: [] },
              { id: '2', roomNumber: '102', status: 'dirty', tasks: [] },
              { id: '3', roomNumber: '103', status: 'ready', tasks: [] },
            ],
          }),
        });
      }
      if (url === '/api/cleaners') {
        return Promise.resolve({ ok: true, json: async () => ({ cleaners: [] }) });
      }
      if (url === '/api/guest-requests') {
        return Promise.resolve({
          ok: true,
          json: async () => ({
            guestRequests: [
              {
                id: 'req-1',
                rawMessage: 'Room 101 needs extra towels',
                roomNumber: '101',
                requestedAction: 'extra_towels',
                reviewStatus: 'pending',
                needsClarification: false,
              },
            ],
          }),
        });
      }
    });

    render(<DashboardPage />);
    expect(screen.getByText('Loading rooms...')).toBeInTheDocument();

    await waitFor(() => {
      expect(screen.getByText('Room 101')).toBeInTheDocument();
      expect(screen.getByText('Room 102')).toBeInTheDocument();
      expect(screen.getByText('Room 103')).toBeInTheDocument();
      expect(screen.getByText(/Room 101 needs extra towels/)).toBeInTheDocument();
    });
  });
});
