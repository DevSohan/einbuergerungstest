import './src/environment.ts';
import { defineConfig } from 'prisma/config';
export default defineConfig({schema:'prisma/schema.prisma', migrations:{path:'prisma/migrations'}, datasource:{url:process.env.DATABASE_URL ?? 'postgresql://ein:ein@localhost:5432/ein'}});
