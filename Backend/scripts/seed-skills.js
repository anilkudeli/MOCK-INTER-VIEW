import 'dotenv/config';
import mongoose from 'mongoose';
import { createSkillModel } from '../src/models/Skill.js';
import { seedSkills } from '../src/utils/seedSkills.js';

const uri = process.env.LOCAL_MONGODB_URI || process.env.MONGODB_URI;
if (!uri) {
  console.error(JSON.stringify({ success: false, message: 'LOCAL_MONGODB_URI or MONGODB_URI is required' }));
  process.exit(1);
}
const connection = mongoose.createConnection();
await connection.openUri(uri);
try {
  const result = await seedSkills(createSkillModel(connection));
  console.log(JSON.stringify({ success: true, data: result }));
} finally {
  await connection.close();
}
