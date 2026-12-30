/**
 * @jest-environment node
 */
import { POST as checkoutRoom } from '@/app/api/rooms/[id]/checkout/route';
import { PATCH as completeTask } from '@/app/api/tasks/[id]/complete/route';
import { PATCH as assignCleaner } from '@/app/api/rooms/[id]/assign/route';
import { GET as getRoom } from '@/app/api/rooms/[id]/route';
import { POST as submitGuestRequest } from '@/app/api/guest-requests/route';
import { PATCH as reviewGuestRequest } from '@/app/api/guest-requests/[id]/review/route';
import { POST as rebalanceRooms } from '@/app/api/rooms/rebalance/route';
import prisma from '@/lib/prisma';
import { parseGuestRequestWithAI } from '@/lib/groq';

jest.mock('@/lib/prisma', () => ({
  __esModule: true,
  default: {
    room: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
      update: jest.fn(),
    },
    cleaner: {
      findMany: jest.fn(),
      findUnique: jest.fn(),
    },
    task: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
      updateMany: jest.fn(),
    },
    guestRequest: {
      findUnique: jest.fn(),
      create: jest.fn(),
      update: jest.fn(),
    },
    $transaction: jest.fn(),
  },
}));

jest.mock('@/lib/groq', () => ({
  parseGuestRequestWithAI: jest.fn(),
}));

beforeEach(() => {
  jest.clearAllMocks();
});

describe('Room status transitions & cleaning tasks', () => {
  test('Occupied -> Dirty after checkout and creates one cleaning task', async () => {
    prisma.room.findUnique.mockResolvedValue({
      id: 'room-1',
      roomNumber: '101',
      status: 'occupied',
      assignedCleanerId: 'cleaner-1',
      tasks: [],
    });

    const mockTx = {
      room: {
        update: jest.fn().mockResolvedValue({ id: 'room-1', status: 'dirty' }),
      },
      task: {
        create: jest.fn().mockResolvedValue({
          id: 'task-1',
          type: 'cleaning',
          status: 'pending',
        }),
      },
    };
    prisma.$transaction.mockImplementation((cb) => cb(mockTx));

    const res = await checkoutRoom(new Request('http://localhost/api/rooms/room-1/checkout', { method: 'POST' }), {
      params: Promise.resolve({ id: 'room-1' }),
    });
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.room.status).toBe('dirty');
    expect(mockTx.task.create).toHaveBeenCalledTimes(1);
  });

  test('Invalid status transition: checking out a ready room returns 400', async () => {
    prisma.room.findUnique.mockResolvedValue({
      id: 'room-3',
      roomNumber: '103',
      status: 'ready',
      tasks: [],
    });

    const res = await checkoutRoom(new Request('http://localhost/api/rooms/room-3/checkout', { method: 'POST' }), {
      params: Promise.resolve({ id: 'room-3' }),
    });

    expect(res.status).toBe(400);
  });

  test('Dirty -> Ready after completing cleaning task', async () => {
    prisma.task.findUnique.mockResolvedValue({
      id: 'task-1',
      roomId: 'room-1',
      type: 'cleaning',
      status: 'pending',
      room: { id: 'room-1', status: 'dirty' },
    });

    const mockTx = {
      task: {
        update: jest.fn().mockResolvedValue({ id: 'task-1', status: 'completed' }),
      },
      room: {
        update: jest.fn().mockResolvedValue({ id: 'room-1', status: 'ready' }),
      },
    };
    prisma.$transaction.mockImplementation((cb) => cb(mockTx));

    const res = await completeTask(new Request('http://localhost/api/tasks/task-1/complete', { method: 'PATCH' }), {
      params: Promise.resolve({ id: 'task-1' }),
    });
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.task.status).toBe('completed');
    expect(data.room.status).toBe('ready');
  });
});

describe('Cleaner assignment & error handling', () => {
  test('Assigns a valid cleaner to a room', async () => {
    prisma.room.findUnique.mockResolvedValue({ id: 'room-1' });
    prisma.cleaner.findUnique.mockResolvedValue({ id: 'cleaner-1', name: 'Maria' });
    prisma.room.update.mockResolvedValue({ id: 'room-1', assignedCleanerId: 'cleaner-1' });

    const req = new Request('http://localhost/api/rooms/room-1/assign', {
      method: 'PATCH',
      body: JSON.stringify({ cleanerId: 'cleaner-1' }),
    });
    const res = await assignCleaner(req, { params: Promise.resolve({ id: 'room-1' }) });

    expect(res.status).toBe(200);
  });

  test('Rejects invalid cleaner ID with 400', async () => {
    prisma.room.findUnique.mockResolvedValue({ id: 'room-1' });
    prisma.cleaner.findUnique.mockResolvedValue(null);

    const req = new Request('http://localhost/api/rooms/room-1/assign', {
      method: 'PATCH',
      body: JSON.stringify({ cleanerId: 'bad-id' }),
    });
    const res = await assignCleaner(req, { params: Promise.resolve({ id: 'room-1' }) });

    expect(res.status).toBe(400);
  });

  test('Non-existent room returns 404', async () => {
    prisma.room.findUnique.mockResolvedValue(null);

    const res = await getRoom(new Request('http://localhost/api/rooms/missing'), {
      params: Promise.resolve({ id: 'missing' }),
    });

    expect(res.status).toBe(404);
  });
});

describe('Guest request AI & review workflow', () => {
  test('Valid AI response creates pending request without creating a task', async () => {
    parseGuestRequestWithAI.mockResolvedValue({
      ok: true,
      data: {
        roomNumber: '101',
        requestedAction: 'extra_towels',
        taskOrNote: 'Deliver extra towels',
        needsClarification: false,
      },
    });
    prisma.room.findUnique.mockResolvedValue({ id: 'room-1', roomNumber: '101' });
    prisma.guestRequest.create.mockResolvedValue({
      id: 'req-1',
      reviewStatus: 'pending',
      aiStatus: 'parsed',
    });

    const req = new Request('http://localhost/api/guest-requests', {
      method: 'POST',
      body: JSON.stringify({ message: 'Room 101 needs extra towels' }),
    });
    const res = await submitGuestRequest(req);

    expect(res.status).toBe(201);
    expect(prisma.task.create).not.toHaveBeenCalled();
  });

  test('AI API failure preserves original guest request', async () => {
    parseGuestRequestWithAI.mockResolvedValue({ ok: false, error: 'Groq down' });
    prisma.guestRequest.create.mockResolvedValue({
      id: 'req-2',
      rawMessage: 'Need pillows',
      aiStatus: 'failed',
      reviewStatus: 'pending',
    });

    const req = new Request('http://localhost/api/guest-requests', {
      method: 'POST',
      body: JSON.stringify({ message: 'Need pillows' }),
    });
    const res = await submitGuestRequest(req);
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data.guestRequest.aiStatus).toBe('failed');
  });

  test('Approving a pending guest request creates a task', async () => {
    prisma.guestRequest.findUnique.mockResolvedValue({
      id: 'req-1',
      rawMessage: 'Room 101 needs extra towels',
      roomNumber: '101',
      taskOrNote: 'Deliver extra towels',
      reviewStatus: 'pending',
    });
    prisma.room.findUnique.mockResolvedValue({
      id: 'room-1',
      roomNumber: '101',
      assignedCleanerId: 'cleaner-1',
    });

    const mockTx = {
      guestRequest: {
        update: jest.fn().mockResolvedValue({ id: 'req-1', reviewStatus: 'approved' }),
      },
      task: {
        create: jest.fn().mockResolvedValue({ id: 'task-2', title: 'Deliver extra towels' }),
      },
    };
    prisma.$transaction.mockImplementation((cb) => cb(mockTx));

    const req = new Request('http://localhost/api/guest-requests/req-1/review', {
      method: 'PATCH',
      body: JSON.stringify({ action: 'approve' }),
    });
    const res = await reviewGuestRequest(req, {
      params: Promise.resolve({ id: 'req-1' }),
    });

    expect(res.status).toBe(200);
    expect(mockTx.task.create).toHaveBeenCalledTimes(1);
  });
});

describe('Cleaner workload rebalance API', () => {
  test('moves dirty room from overloaded cleaner (>= 8 tasks) to lighter cleaner', async () => {
    prisma.cleaner.findMany.mockResolvedValue([
      { id: 'c1', name: 'Priya Patel' },
      { id: 'c2', name: 'David Lee' },
    ]);

    const overloadedRooms = Array.from({ length: 8 }, (_, i) => ({
      id: `r-${i}`,
      roomNumber: `30${i + 1}`,
      status: 'dirty',
      assignedCleanerId: 'c1',
      tasks: [{ id: `t-${i}`, status: 'pending' }],
    }));

    prisma.room.findMany.mockResolvedValue(overloadedRooms);
    prisma.room.update.mockResolvedValue({});
    prisma.task.updateMany.mockResolvedValue({});
    prisma.$transaction.mockResolvedValue([]);

    const res = await rebalanceRooms();
    const data = await res.json();

    expect(res.status).toBe(200);
    expect(data.movedCount).toBeGreaterThan(0);
    expect(data.moves[0].assignedTo).toBe('David Lee');
    expect(prisma.$transaction).toHaveBeenCalledTimes(1);
  });
});
