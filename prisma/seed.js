const { PrismaClient } = require('@prisma/client');

const prisma = new PrismaClient();

async function main() {
  console.log('Seeding Butler AI database...');

  // Clear existing data so seeding is repeatable
  await prisma.bookingEvent.deleteMany();
  await prisma.guestRequest.deleteMany();
  await prisma.task.deleteMany();
  await prisma.room.deleteMany();
  await prisma.cleaner.deleteMany();

  // Create sample cleaners
  const maria = await prisma.cleaner.create({ data: { name: 'Maria Garcia' } });
  const john = await prisma.cleaner.create({ data: { name: 'John Smith' } });
  const priya = await prisma.cleaner.create({ data: { name: 'Priya Patel' } });

  // Create 10 sample rooms (including 101, 102, 103)
  const roomsData = [
    { roomNumber: '101', status: 'occupied', guestName: 'Alice Johnson', assignedCleanerId: maria.id },
    { roomNumber: '102', status: 'dirty', guestName: null, assignedCleanerId: john.id },
    { roomNumber: '103', status: 'ready', guestName: null, assignedCleanerId: priya.id },
    { roomNumber: '104', status: 'occupied', guestName: 'Bob Williams', assignedCleanerId: maria.id },
    { roomNumber: '105', status: 'dirty', guestName: null, assignedCleanerId: null },
    { roomNumber: '106', status: 'ready', guestName: null, assignedCleanerId: john.id },
    { roomNumber: '107', status: 'occupied', guestName: 'Clara Davis', assignedCleanerId: priya.id },
    { roomNumber: '108', status: 'ready', guestName: null, assignedCleanerId: null },
    { roomNumber: '109', status: 'dirty', guestName: null, assignedCleanerId: maria.id },
    { roomNumber: '110', status: 'occupied', guestName: 'David Lee', assignedCleanerId: john.id },
  ];

  const createdRooms = {};
  for (const room of roomsData) {
    const created = await prisma.room.create({ data: room });
    createdRooms[created.roomNumber] = created;
  }

  // Create pending cleaning tasks for dirty rooms
  await prisma.task.createMany({
    data: [
      {
        roomId: createdRooms['102'].id,
        title: 'Standard checkout cleaning',
        type: 'cleaning',
        status: 'pending',
        assignedCleanerId: john.id,
      },
      {
        roomId: createdRooms['105'].id,
        title: 'Standard checkout cleaning',
        type: 'cleaning',
        status: 'pending',
      },
      {
        roomId: createdRooms['109'].id,
        title: 'Standard checkout cleaning',
        type: 'cleaning',
        status: 'pending',
        assignedCleanerId: maria.id,
      },
    ],
  });

  console.log('Seed completed: 3 cleaners, 10 rooms, 3 pending cleaning tasks.');
}

main()
  .catch((error) => {
    console.error('Error seeding database:', error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
