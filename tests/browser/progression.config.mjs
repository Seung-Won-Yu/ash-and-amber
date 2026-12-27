import {defineConfig} from '@playwright/test';
import base from './fullrun.config.mjs';
export default defineConfig({...base, testMatch: 'progression-fullrun.spec.mjs'});
