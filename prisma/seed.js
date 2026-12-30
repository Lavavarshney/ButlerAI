const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

const GUEST_NAMES = [
  'Alice Johnson', 'Bob Williams', 'Clara Davis', 'David Lee',
  'Emma Wilson', 'Frank Miller', 'Grace Taylor', 'Henry Brown',
  'Iris Clark', 'Jack Lewis', 'Maya Patel', 'Noah Kim',
];

async function main() {
  console.log('Seeding Butler AI database with 100 rooms...');

  await prisma.bookingEvent.deleteMany();
  await prisma.guestRequest.deleteMany();
  await prisma.task.deleteMany();
  await prisma.room.deleteMany();
  await prisma.cleaner.deleteMany();

  const cleaners = await Promise.all([
    prisma.cleaner.create({ data: { name: 'Maria Garcia' } }),
    prisma.cleaner.create({ data: { name: 'John Smith' } }),
    prisma.cleaner.create({ data: { name: 'Priya Patel' } }),
    prisma.cleaner.create({ data: { name: 'David Lee' } }),
  ]);

  const roomsData = [];
  // 4 floors x 25 rooms = 100 rooms with distinct, realistic floor workloads
  const floorProfiles = {
    1: { dirtyMax: 3, occupiedMax: 10 },  // Floor 1: mostly ready (calm)
    2: { dirtyMax: 7, occupiedMax: 15 },  // Floor 2: mixed workload
    3: { dirtyMax: 14, occupiedMax: 21 }, // Floor 3: behind schedule (bottleneck)
    4: { dirtyMax: 2, occupiedMax: 18 },  // Floor 4: high occupancy, few dirty
  };

  for (let floor = 1; floor <= 4; floor++) {
    const profile = floorProfiles[floor];
    for (let num = 1; num <= 25; num++) {
      const roomNumber = `${floor}${String(num).padStart(2, '0')}`;
      const index = (floor - 1) * 25 + num;

      let status = 'ready';
      if (num <= profile.dirtyMax) {
        status = 'dirty';
      } else if (num <= profile.occupiedMax) {
        status = 'occupied';
      }

      const cleaner = cleaners[(floor - 1) % cleaners.length];
      roomsData.push({
        roomNumber,
        status,
        guestName: status === 'occupied' ? GUEST_NAMES[index % GUEST_NAMES.length] : null,
        assignedCleanerId: status === 'dirty' && num % 3 === 0 ? null : cleaner.id,
      });
    }
  }

  const createdRooms = [];
  for (const room of roomsData) {
    createdRooms.push(await prisma.room.create({ data: room }));
  }

  const dirtyTasks = createdRooms
    .filter((r) => r.status === 'dirty')
    .map((r) => ({
      roomId: r.id,
      title: 'Standard checkout cleaning',
      type: 'cleaning',
      status: 'pending',
      assignedCleanerId: r.assignedCleanerId,
    }));

  if (dirtyTasks.length > 0) {
    await prisma.task.createMany({ data: dirtyTasks });
  }

  console.log(
    `Seed completed: ${cleaners.length} cleaners, ${createdRooms.length} rooms, ${dirtyTasks.length} pending cleaning tasks.`
  );
}

main()
  .catch((error) => {
    console.error('Error seeding database:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
