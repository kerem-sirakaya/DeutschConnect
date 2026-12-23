import { build } from 'vite';
import { vercelBuildConfig } from './vercelEnv.mjs';

const { mode } = vercelBuildConfig(process.env);
await build({ mode });
