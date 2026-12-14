import 'dotenv/config';
import mongoose from 'mongoose';
import { VirtualLearnerModel } from '../src/modules/learners/virtual-learner.model.js';
import { learnerCatalogueSeed } from '../src/modules/learners/learner-catalogue.seed.js';

if ((process.env.NODE_ENV ?? 'development') !== 'development') {
  throw new Error('Learner catalogue seeding is restricted to NODE_ENV=development.');
}
if (!process.env.MONGODB_URI) {
  throw new Error('MONGODB_URI is required to seed the development learner catalogue.');
}

try {
  await mongoose.connect(process.env.MONGODB_URI, { autoIndex: true });
  for (const learner of learnerCatalogueSeed) {
    await VirtualLearnerModel.updateOne(
      { name: learner.name },
      { $set: learner },
      { upsert: true, runValidators: true },
    );
  }
  await VirtualLearnerModel.deleteMany({ name: { $in: ['Noor', 'Sami', 'Hana'] } });
  console.log(`Seeded ${learnerCatalogueSeed.length} virtual learner profiles in the development database.`);
} finally {
  await mongoose.disconnect();
}
