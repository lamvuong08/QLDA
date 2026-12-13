import { loadEnv } from '../src/config/env.js';
import { runDatabaseCommand } from './db-version.js';

const [command, ...flags] = process.argv.slice(2);
try {
  if (!['status', 'migrate', 'seed', 'setup-local'].includes(command) ||
      flags.some(flag => !['--test', '--allow-main', '--accounts', '--local-accounts'].includes(flag)) ||
      ((flags.includes('--accounts') || flags.includes('--local-accounts')) && command !== 'seed') ||
      (flags.includes('--local-accounts') && flags.some(flag => flag !== '--local-accounts')) ||
      (command === 'setup-local' && flags.length)) {
    throw new Error('Cú pháp: status|migrate|seed [--test] [--allow-main] [--accounts] hoặc seed --local-accounts | setup-local');
  }
  const test = flags.includes('--test');
  const config = loadEnv(test);
  if (test && config.nodeEnv !== 'test') throw new Error('--test yêu cầu NODE_ENV=test.');
  console.log(JSON.stringify(await runDatabaseCommand(config, command, {
    allowMain: !test && flags.includes('--allow-main'),
    accounts: flags.includes('--accounts'),
    localAccounts: flags.includes('--local-accounts'),
    localSeedEnabled: process.env.ALLOW_LOCAL_ACCOUNT_SEED === 'true',
    password: command === 'setup-local' || flags.includes('--local-accounts')
      ? process.env.LOCAL_ACCOUNT_SEED_PASSWORD
      : process.env.TEST_ACCOUNT_PASSWORD,
  })));
} catch (error) {
  console.error(error.code ?? error.message);
  process.exitCode = 1;
}
