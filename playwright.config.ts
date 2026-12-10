import {defineConfig} from '@playwright/test';
import * as os from 'os';
import * as path from 'path';

/**
 * Studio browser tests (tests/studio). Everything Playwright writes lives outside the project, because every project
 * file is synced to BGA Studio over SFTP: the saved login session and the results / screenshots.
 *   npm run studio:login   once, log in by hand (session saved, no password stored)
 *   npm run studio:table   create + start a test table (its id is saved for the specs)
 *   npm run studio:test    run the specs (STUDIO_TABLE=<table id> overrides the saved table)
 * BGA_AUTH=<file> uses another saved session (e.g. one from another game's project: same Studio account).
 */
export const STATE_DIR = path.join(os.homedir(), '.bga-mygamejj-playwright');
export const AUTH_FILE = process.env.BGA_AUTH ?? path.join(STATE_DIR, 'auth.json');

export default defineConfig({
    testDir: 'tests/studio',
    outputDir: path.join(STATE_DIR, 'results'),
    reporter: [['list'], ['html', {outputFolder: path.join(STATE_DIR, 'report'), open: 'never'}]],
    // Studio is slow and the specs share one table: run them one at a time
    workers: 1,
    fullyParallel: false,
    timeout: 120_000,
    expect: {timeout: 20_000},
    use: {
        baseURL: 'https://studio.boardgamearena.com',
        storageState: AUTH_FILE,
        viewport: {width: 1400, height: 1000},
        // Studio plays sounds on load: without this, headless Chromium blocks them and logs play() errors
        launchOptions: {args: ['--autoplay-policy=no-user-gesture-required']},
        screenshot: 'only-on-failure',
        trace: 'retain-on-failure',
    },
    projects: [
        // starts without a session (an empty state: `undefined` would fall back to AUTH_FILE, which doesn't exist yet)
        {name: 'login', testMatch: /login\.setup\.ts/, use: {storageState: {cookies: [], origins: []}, headless: false}},
        {name: 'studio', testMatch: /.*\.spec\.ts/},
    ],
});
