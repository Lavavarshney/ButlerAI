import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// GET /api/rooms/[id] - Fetch a single room by ID
export async function GET(request, { params }) {
  try {
    const { id } = await params;

    const room = await prisma.room.findUnique({
      where: { id },
      include: {
        assignedCleaner: true,
        tasks: {
          orderBy: { createdAt: 'desc' },
          include: { assignedCleaner: true },
        },
        guestRequests: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    return NextResponse.json({ room }, { status: 200 });
  } catch (error) {
    console.error('GET /api/rooms/[id] error:', error);
    return NextResponse.json(
      { error: 'Failed to load room details' },
      { status: 500 }
    );
  }
}
