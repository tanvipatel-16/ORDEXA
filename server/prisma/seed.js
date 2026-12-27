// Local demo user for testing only:  npm run seed
// Login: demo@ordexa.local / demo12345   (never use on production)
require('dotenv').config();
const bcrypt = require('bcryptjs');
const prisma = require('../src/config/db');
const { seedWelcome } = require('../src/utils/helpers');

(async () => {
  const email = 'demo@ordexa.local';
  let user = await prisma.user.findUnique({ where: { email } });
  if (!user) {
    user = await prisma.user.create({
      data: { name: 'Tanvi', email, passwordHash: await bcrypt.hash('demo12345', 10) },
    });
    await seedWelcome(user.id);
  }
  console.log('Demo user ready:', email, '/ demo12345');
  await prisma.$disconnect();
})();
