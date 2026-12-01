import 'dotenv/config';
import mongoose from 'mongoose';
import { createJobRoleModel } from '../src/models/JobRole.js';
import { seedJobRoles } from '../src/utils/seedJobRoles.js';

const uri = process.env.LOCAL_MONGODB_URI || process.env.MONGODB_URI;
if (!uri) process.exit(1);
const connection = mongoose.createConnection();
await connection.openUri(uri);
try { console.log(JSON.stringify({ success: true, data: await seedJobRoles(createJobRoleModel(connection)) })); }
finally { await connection.close(); }
