import { app } from './app.js';
import { env } from './config/env.js';

app.listen(env.port, () => {
  console.log(`API dang chay tai http://localhost:${env.port}/api`);
});
