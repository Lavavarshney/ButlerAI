import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// GET /api/rooms - Fetch all rooms with their assigned cleaner and tasks
export async function GET() {
  try {
    const rooms = await prisma.room.findMany({
      orderBy: { roomNumber: 'asc' },
      include: {
        assignedCleaner: true,
        tasks: {
          orderBy: { createdAt: 'desc' },
          include: { assignedCleaner: true },
        },

      },
    });

    return NextResponse.json({ rooms }, { status: 200 });
  } catch (error) {
    console.error('GET /api/rooms error:', error);
    return NextResponse.json(
      { error: 'Failed to load rooms' },
      { status: 500 }
    );
  }
}
