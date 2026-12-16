import { NextResponse } from 'next/server';
import prisma from '@/lib/prisma';

// GET /api/cleaners - Fetch all cleaners for assignment dropdowns
export async function GET() {
  try {
    const cleaners = await prisma.cleaner.findMany({
      orderBy: { name: 'asc' },
    });

    return NextResponse.json({ cleaners }, { status: 200 });
  } catch (error) {
    console.error('GET /api/cleaners error:', error);
    return NextResponse.json(
      { error: 'Failed to load cleaners' },
      { status: 500 }
    );
  }
}
