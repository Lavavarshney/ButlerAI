import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// POST /api/rooms/rebalance - Move dirty rooms from overloaded cleaners (>= 8 pending tasks)
// to the cleaner with the fewest pending tasks
export async function POST() {
  try {
    const cleaners = await prisma.cleaner.findMany();
    const rooms = await prisma.room.findMany({
      include: {
        tasks: { where: { status: 'pending' } },
      },
    });

    if (cleaners.length < 2) {
      return NextResponse.json(
        { message: 'Need at least 2 cleaners to rebalance', movedCount: 0 },
        { status: 200 }
      );
    }

    // Track pending task counts per cleaner
    const load = {};
    for (const c of cleaners) load[c.id] = 0;
    for (const r of rooms) {
      if (r.assignedCleanerId && load[r.assignedCleanerId] !== undefined) {
        load[r.assignedCleanerId] += r.tasks.length;
      }
    }

    let movedCount = 0;
    const moves = [];

    for (const r of rooms) {
      if (r.status !== 'dirty' || !r.assignedCleanerId || r.tasks.length === 0) continue;

      const fromId = r.assignedCleanerId;
      if (load[fromId] < 8) continue;

      // Find the cleaner with the fewest pending tasks
      const sorted = [...cleaners].sort((a, b) => load[a.id] - load[b.id]);
      const target = sorted[0];
      if (!target || target.id === fromId || load[target.id] >= load[fromId] - 1) continue;

      moves.push({
        roomId: r.id,
        roomNumber: r.roomNumber,
        taskIds: r.tasks.map((t) => t.id),
        toId: target.id,
        toName: target.name,
      });
      load[fromId] -= r.tasks.length;
      load[target.id] += r.tasks.length;
      movedCount += 1;
    }

    if (moves.length > 0) {
      await prisma.$transaction(
        moves.flatMap((m) => [
          prisma.room.update({
            where: { id: m.roomId },
            data: { assignedCleanerId: m.toId },
          }),
          prisma.task.updateMany({
            where: { id: { in: m.taskIds } },
            data: { assignedCleanerId: m.toId },
          }),
        ])
      );
    }

    const summaryList = moves.map((m) => `Room ${m.roomNumber} → ${m.toName}`).join(', ');

    return NextResponse.json(
      {
        message:
          movedCount > 0
            ? `Rebalanced ${movedCount} dirty room(s): ${summaryList}.`
            : 'Workloads are already balanced.',
        movedCount,
        moves: moves.map((m) => ({ roomNumber: m.roomNumber, assignedTo: m.toName })),
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('POST /api/rooms/rebalance error:', error);
    return NextResponse.json(
      { error: 'Failed to rebalance cleaner workload' },
      { status: 500 }
    );
  }
}
