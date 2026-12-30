import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
 //reviewing schema for guest requests
const reviewSchema = z.object({
  action: z.enum(['approve', 'reject']),
  roomNumber: z.string().trim().optional(),
  taskOrNote: z.string().trim().optional(),
});

// PATCH /api/guest-requests/[id]/review - Approve or reject a guest request
export async function PATCH(request, { params }) {
  try {
    const { id } = await params; // Extract the guest request ID from the route parameters
    const body = await request.json();  // Parse the request body as JSON

    const parsed = reviewSchema.safeParse(body);  // Validate the request body against the review schema
    if (!parsed.success) {   // If validation fails, return a 400 Bad Request response with the validation error message
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid review input' },
        { status: 400 }
      );
    }

    const { action, roomNumber: overrideRoomNumber, taskOrNote: overrideNote } =
      parsed.data; // Destructure the validated data from the parsed request body

    const existing = await prisma.guestRequest.findUnique({ where: { id } }); // Fetch the existing guest request from the database using the provided ID
    if (!existing) {
      return NextResponse.json(
        { error: 'Guest request not found' },
        { status: 404 }
      );
    }

    if (existing.reviewStatus !== 'pending') { // If the guest request has already been reviewed (approved or rejected), return a 400 Bad Request response
      return NextResponse.json(
        { error: `Request has already been ${existing.reviewStatus}` },
        { status: 400 }
      );
    }

    if (action === 'reject') {  // If the action is to reject the guest request, update its review status to 'rejected' in the database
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
    const finalRoomNumber = overrideRoomNumber || existing.roomNumber; // Determine the final room number to use for approval, either from the override or the existing request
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

    const result = await prisma.$transaction(async (tx) => {  // Start a database transaction to ensure atomicity of the approval process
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

      const task = await tx.task.create({  // Create a new task in the database for the approved guest request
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
