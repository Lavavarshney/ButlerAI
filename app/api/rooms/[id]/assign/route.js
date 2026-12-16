import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';

const assignSchema = z.object({
  cleanerId: z.string().min(1, 'Cleaner ID is required'),
});

// PATCH /api/rooms/[id]/assign - Assign a cleaner to a room
export async function PATCH(request, { params }) {
  try {
    const { id } = await params;
    const body = await request.json();

    const parsed = assignSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid input' },
        { status: 400 }
      );
    }

    const { cleanerId } = parsed.data;

    const room = await prisma.room.findUnique({ where: { id } });
    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    const cleaner = await prisma.cleaner.findUnique({ where: { id: cleanerId } });
    if (!cleaner) {
      return NextResponse.json({ error: 'Cleaner not found' }, { status: 400 });
    }

    const updatedRoom = await prisma.room.update({
      where: { id },
      data: { assignedCleanerId: cleanerId },
      include: {
        assignedCleaner: true,
        tasks: { orderBy: { createdAt: 'desc' } },
      },
    });

    return NextResponse.json({ room: updatedRoom }, { status: 200 });
  } catch (error) {
    console.error('PATCH /api/rooms/[id]/assign error:', error);
    return NextResponse.json(
      { error: 'Failed to assign cleaner' },
      { status: 500 }
    );
  }
}
