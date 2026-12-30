import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// GET /api/tasks - Fetch all tasks (optionally filtered by status or roomId)
export async function GET(request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status');
    const roomId = searchParams.get('roomId');
const sortedTasks = [
  ...tasks.filter((t) => t.priority === 'high'),
  ...tasks.filter((t) => t.priority === 'medium'),
  ...tasks.filter((t) => t.priority === 'low'),
];
    const where = {};
    if (status) where.status = status;
    if (roomId) where.roomId = roomId;
     
    const tasks = await prisma.task.findMany({
      where,
      orderBy: [{priority:sortedTasks},{createdAt: 'desc'}],
      include: {
        room: true,
        assignedCleaner: true,
      },
    });

    return NextResponse.json({ tasks }, { status: 200 });
  } catch (error) {
    console.error('GET /api/tasks error:', error);
    return NextResponse.json(
      { error: 'Failed to load tasks' },
      { status: 500 }
    );
  }
}
