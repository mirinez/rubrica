import { rmSync } from 'node:fs';

rmSync('.data', { recursive: true, force: true });
console.log('Data deleted. The sample data is created again when the app starts.');
