// Gives a new Copilot app worktree the root checkout's .env (gitignored, so worktrees lack it)
import { copyFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const source = join(process.env.COPILOT_ROOT_PATH ?? '.', '.env');

if (!existsSync('.env') && existsSync(source)) {
	copyFileSync(source, '.env');
	console.log(`Copied ${source}`);
}
