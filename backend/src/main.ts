import { createApplication } from './app.js';
const app = await createApplication();
await app.listen(Number(process.env.PORT ?? 3001), '0.0.0.0');
console.log('Backend listening on port ' + (process.env.PORT ?? 3001));
