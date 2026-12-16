import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// PATCH /api/tasks/[id]/complete - Mark a task as completed
export async function PATCH(request, { params }) {
  try {
    const { id } = await params;

    const task = await prisma.task.findUnique({
      where: { id },
      include: { room: true },
    });

    if (!task) {
      return NextResponse.json({ error: 'Task not found' }, { status: 404 });
    }

    if (task.status === 'completed') {
      return NextResponse.json(
        { error: 'Task is already completed' },
        { status: 400 }
      );
    }

    const result = await prisma.$transaction(async (tx) => {
      const updatedTask = await tx.task.update({
        where: { id },
        data: { status: 'completed' },
      });

      let updatedRoom = task.room;
      // Completing a cleaning task marks a dirty room as ready
      if (task.type === 'cleaning' && task.room.status === 'dirty') {
        updatedRoom = await tx.room.update({
          where: { id: task.roomId },
          data: { status: 'ready' },
        });
      }

      return { updatedTask, updatedRoom };
    });

    return NextResponse.json(
      {
        message: 'Task completed',
        task: result.updatedTask,
        room: result.updatedRoom,
      },
      { status: 200 }
    );
  } catch (error) {
    console.error('PATCH /api/tasks/[id]/complete error:', error);
    return NextResponse.json(
      { error: 'Failed to complete task' },
      { status: 500 }
    );
  }
}
