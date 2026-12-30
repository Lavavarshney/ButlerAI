import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// POST /api/rooms/[id]/checkin- Check in a ready room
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

    // Only ready rooms can be checked in
    if (room.status !== 'ready') {
      return NextResponse.json(
        { error: `Cannot check in a room that is currently ${room.status}` },
        { status: 400 }
      );
    }
   const updatedRoom = await prisma.room.update({
    where:{id},
    data:{
        status:'occupied',
        guestName:'Guest'
    }
   });
    return NextResponse.json({ room: updatedRoom }, { status: 200 });
  } catch (error) {
    console.error('Error checking in room:', error);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}