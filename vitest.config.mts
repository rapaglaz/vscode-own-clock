import { defineConfig } from 'vitest/config';

// Workers inherit the environment, so all specs see the same time zone on every machine.
process.env.TZ = 'UTC';

export default defineConfig({
  test: {
    include: ['src/**/*.spec.ts'],
    environment: 'node',
  },
});
