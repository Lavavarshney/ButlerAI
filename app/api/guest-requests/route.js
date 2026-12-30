import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';
import { parseGuestRequestWithAI } from '@/lib/groq';

const createRequestSchema = z.object({
  message: z.string().trim().min(1, 'Guest request message is required'),
});

// GET /api/guest-requests - List all guest requests
export async function GET() {
  try {
    const guestRequests = await prisma.guestRequest.findMany({
      orderBy: { createdAt: 'desc' },
      include: { room: true },
    });

    return NextResponse.json({ guestRequests }, { status: 200 });
  } catch (error) {
    console.error('GET /api/guest-requests error:', error);
    return NextResponse.json(
      { error: 'Failed to load guest requests' },
      { status: 500 }
    );
  }
}

// POST /api/guest-requests - Parse a guest request with Groq AI and store for staff review
export async function POST(request) {
  try {
    const body = await request.json();
    const parsed = createRequestSchema.safeParse(body);

    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid input' },
        { status: 400 }
      );
    }

    const rawMessage = parsed.data.message;
    const aiResult = await parseGuestRequestWithAI(rawMessage);

    // If Groq fails, still preserve the original request for staff review
    if (!aiResult.ok) {
      const saved = await prisma.guestRequest.create({
        data: {
          rawMessage,
          needsClarification: true,
          aiStatus: 'failed',
          reviewStatus: 'pending',
        
        },
      });

      return NextResponse.json(
        {
          guestRequest: saved,
          warning: 'AI parsing failed, but your request was saved for staff review.',
        },
        { status: 201 }
      );
    }

    const { roomNumber, requestedAction, taskOrNote, needsClarification } =
      aiResult.data;

    // Look up room if a roomNumber was explicitly provided
    let room = null;
    if (roomNumber) {
      room = await prisma.room.findUnique({ where: { roomNumber } });
    }

    const isAmbiguous = needsClarification || !roomNumber || !room;

    const saved = await prisma.guestRequest.create({
      data: {
        rawMessage,
        roomNumber,
        roomId: room ? room.id : null,
        requestedAction,
        taskOrNote,
        needsClarification: isAmbiguous,
        aiStatus: isAmbiguous ? 'ambiguous' : 'parsed',
        reviewStatus: 'pending',
      },
      include: { room: true },
    });

    return NextResponse.json({ guestRequest: saved }, { status: 201 });
  } catch (error) {
    console.error('POST /api/guest-requests error:', error);
    return NextResponse.json(
      { error: 'Failed to submit guest request' },
      { status: 500 }
    );
  }
}
