import { build } from 'vite';
import { portableConfig } from './deploymentEnv.mjs';

const { mode } = portableConfig(process.env);
await build({ mode, build: { outDir: 'dist-staging' } });
