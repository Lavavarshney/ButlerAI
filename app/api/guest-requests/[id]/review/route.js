import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';

const reviewSchema = z.object({
  action: z.enum(['approve', 'reject']),
  roomNumber: z.string().trim().optional(),
  taskOrNote: z.string().trim().optional(),
});

// PATCH /api/guest-requests/[id]/review - Approve or reject a guest request
export async function PATCH(request, { params }) {
  try {
    const { id } = await params;
    const body = await request.json();

    const parsed = reviewSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid review input' },
        { status: 400 }
      );
    }

    const { action, roomNumber: overrideRoomNumber, taskOrNote: overrideNote } =
      parsed.data;

    const existing = await prisma.guestRequest.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json(
        { error: 'Guest request not found' },
        { status: 404 }
      );
    }

    if (existing.reviewStatus !== 'pending') {
      return NextResponse.json(
        { error: `Request has already been ${existing.reviewStatus}` },
        { status: 400 }
      );
    }

    if (action === 'reject') {
      const rejected = await prisma.guestRequest.update({
        where: { id },
        data: { reviewStatus: 'rejected' },
      });

      return NextResponse.json(
        { message: 'Guest request rejected', guestRequest: rejected },
        { status: 200 }
      );
    }

    // Approve: require a valid roomNumber
    const finalRoomNumber = overrideRoomNumber || existing.roomNumber;
    if (!finalRoomNumber) {
      return NextResponse.json(
        { error: 'Room number is required to approve this request' },
        { status: 400 }
      );
    }

    const room = await prisma.room.findUnique({
      where: { roomNumber: finalRoomNumber },
    });

    if (!room) {
      return NextResponse.json(
        { error: `Room ${finalRoomNumber} not found` },
        { status: 404 }
      );
    }

    const finalTaskTitle =
      overrideNote || existing.taskOrNote || existing.rawMessage;

    const result = await prisma.$transaction(async (tx) => {
      const approved = await tx.guestRequest.update({
        where: { id },
        data: {
          reviewStatus: 'approved',
          roomNumber: finalRoomNumber,
          roomId: room.id,
          taskOrNote: finalTaskTitle,
          needsClarification: false,
        },
      });

      const task = await tx.task.create({
        data: {
          roomId: room.id,
          title: finalTaskTitle,
          type: 'guest_request',
          status: 'pending',
          assignedCleanerId: room.assignedCleanerId,
        },
      });

      return { approved, task };
    });

    return NextResponse.json(
      {
        message: `Approved and created task for Room ${finalRoomNumber}`,
        guestRequest: result.approved,
        task: result.task,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('PATCH /api/guest-requests/[id]/review error:', error);
    return NextResponse.json(
      { error: 'Failed to review guest request' },
      { status: 500 }
    );
  }
}
