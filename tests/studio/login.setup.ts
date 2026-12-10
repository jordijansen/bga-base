import {test} from '@playwright/test';
import * as fs from 'fs';
import {AUTH_FILE, STATE_DIR} from '../../playwright.config';

/**
 * One-time login (npm run studio:login): opens a visible browser on Studio. Log in by hand, then press "Resume" in the
 * Playwright Inspector window. The session (cookies) is saved to ~/.bga-mygamejj-playwright/auth.json, outside the
 * project; no password is stored. Run it again when the session expires.
 */
test('log in to BGA Studio', async ({page}) => {
    test.setTimeout(15 * 60_000);
    fs.mkdirSync(STATE_DIR, {recursive: true, mode: 0o700});
    await page.goto('/');
    console.log('Log in to Studio in the browser window, then press Resume in the Playwright Inspector.');
    await page.pause();
    await page.context().storageState({path: AUTH_FILE});
    fs.chmodSync(AUTH_FILE, 0o600);
    console.log(`Session saved to ${AUTH_FILE}`);
});
