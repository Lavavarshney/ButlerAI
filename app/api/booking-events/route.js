import { NextResponse } from 'next/server';
import { z } from 'zod';
import prisma from '@/lib/prisma';

const rawEventSchema = z   
  .object({
    eventId: z.string().min(1).optional(),   
    event_id: z.string().min(1).optional(),
    roomNumber: z.string().min(1).optional(), 
    room: z.string().min(1).optional(),
    eventType: z.enum(['check_in', 'check_out', 'checkin', 'checkout']).optional(),
    type: z.enum(['check_in', 'check_out', 'checkin', 'checkout']).optional(),
    guestName: z.string().optional().nullable(),
    occurredAt: z.string().datetime().optional(),
    occurred_at: z.string().datetime().optional(),
  })
  .transform((e) => ({
    eventId: e.eventId || e.event_id,
    roomNumber: e.roomNumber || e.room,
    eventType:
      (e.eventType || e.type) === 'checkin'
        ? 'check_in'
        : (e.eventType || e.type) === 'checkout'
        ? 'check_out'
        : e.eventType || e.type,
    guestName: e.guestName || null,
    occurredAt: e.occurredAt || e.occurred_at,
  }))
  .refine((e) => e.eventId && e.roomNumber && e.eventType && e.occurredAt, {
    message: 'Missing required event fields (event_id, type, room, occurred_at)',
  });

const batchSchema = z.object({
  events: z.array(rawEventSchema).min(1),   
});

// POST /api/booking-events - Ingest messy (duplicate / out-of-order) booking events
export async function POST(request) {
  try {
    const body = await request.json();
    const normalizedBody = Array.isArray(body.events)  //normalize input to always be an array of events
      ? body
      : { events: [body] };

    const parsed = batchSchema.safeParse(normalizedBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || 'Invalid booking event' },
        { status: 400 }
      );
    }

    const affectedRooms = new Set();
    let skippedDuplicates = 0;

    for (const evt of parsed.data.events) {
      affectedRooms.add(evt.roomNumber);
      const existing = await prisma.bookingEvent.findUnique({
        where: { eventId: evt.eventId },
      });

      if (existing) {
        skippedDuplicates += 1;
        continue;
      }

      await prisma.bookingEvent.create({
        data: {
          eventId: evt.eventId,
          roomNumber: evt.roomNumber,
          eventType: evt.eventType,
          guestName: evt.guestName || null,
          occurredAt: new Date(evt.occurredAt),
        },
      });
    }

    // Recompute final room status using chronological occurredAt order
    const updatedRooms = [];
    for (const roomNumber of affectedRooms) {
      const room = await prisma.room.findUnique({
        where: { roomNumber },
        include: {
          tasks: { where: { type: 'cleaning', status: 'pending' } },
        },
      });
      if (!room) continue;

      const events = await prisma.bookingEvent.findMany({
        where: { roomNumber },
        orderBy: { occurredAt: 'asc' },
      });
      if (events.length === 0) continue;

      const latest = events[events.length - 1];

      if (latest.eventType === 'check_in') {
        const updated = await prisma.room.update({
          where: { id: room.id },
          data: {
            status: 'occupied',
            guestName: latest.guestName || 'Guest',
          },
        });
        updatedRooms.push(updated);
      } else if (latest.eventType === 'check_out') {
        const updated = await prisma.room.update({
          where: { id: room.id },
          data: {
            status: 'dirty',
            guestName: null,
          },
        });
        if (room.tasks.length === 0) {
          await prisma.task.create({
            data: {
              roomId: room.id,
              title: 'Standard checkout cleaning',
              type: 'cleaning',
              status: 'pending',
              assignedCleanerId: room.assignedCleanerId,
            },
          });
        }
        updatedRooms.push(updated);
      }
    }

    return NextResponse.json(
      {
        message: 'Booking events processed',
        skippedDuplicates,
        updatedRooms,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('POST /api/booking-events error:', error);
    return NextResponse.json(
      { error: 'Failed to process booking events' },
      { status: 500 }
    );
  }
}
