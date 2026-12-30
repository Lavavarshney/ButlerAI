import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// POST /api/rooms/[id]/checkout - Check out an occupied room
export async function POST(request, { params }) {
  try {
    const { id } = await params;

    const room = await prisma.room.findUnique({
      where: { id },
      include: {
        tasks: {
          where: { type: 'cleaning', status: 'pending' },
        },
      },
    });

    if (!room) {
      return NextResponse.json({ error: 'Room not found' }, { status: 404 });
    }

    // Only occupied rooms can be checked out
    if (room.status !== 'occupied') {
      return NextResponse.json(
        { error: `Cannot check out a room that is currently ${room.status}` },
        { status: 400 }
      );
    }

    // Update room to dirty and create priority and create a cleaning task if none is active
    const result = await prisma.$transaction(async (tx) => {
      const updatedRoom = await tx.room.update({
        where: { id },
        data: {
          status: 'dirty',
          guestName: null,
        },
      });

      let task = room.tasks[0] || null;
      if (!task) {
        task = await tx.task.create({
          data: {
            roomId: id,
            title: 'Standard checkout cleaning',
            type: 'cleaning',
            status: 'pending',
            priority: 'medium',
            assignedCleanerId: room.assignedCleanerId,
          },
        });
      }

      return { updatedRoom, task };
    });

    return NextResponse.json(
      {
        message: `Room ${room.roomNumber} checked out and marked dirty`,
        room: result.updatedRoom,
        task: result.task,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('POST /api/rooms/[id]/checkout error:', error);
    return NextResponse.json(
      { error: 'Failed to check out guest' },
      { status: 500 }
    );
  }
}
