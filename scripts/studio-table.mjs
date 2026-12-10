#!/usr/bin/env node
/**
 * Creates and starts a BGA Studio table for the Studio specs, with the saved login session (npm run studio:login).
 *
 *   node scripts/studio-table.mjs run [args]     create + start a table, run the Studio specs on it, Express STOP it
 *                                                (npm run studio:run; args go to playwright, e.g. a spec file)
 *   node scripts/studio-table.mjs create         create a table, Express start it, print its id (+ players and state)
 *   node scripts/studio-table.mjs start <table>  Express start an existing (not started) table
 *   node scripts/studio-table.mjs info <table>   print the players and current state of a table
 *   node scripts/studio-table.mjs stop <table>   Express STOP a table (in-game menu, top right) when done with it
 *
 * Then: STUDIO_TABLE=<id> npm run studio:test
 *
 * The table uses the default options and player count of the lobby (Express start fills the seats set before it
 * starts). After changing gameinfos / options / stats, reload the game information in the Studio control panel first.
 * Env: BGA_GAME (default package.json name), BGA_GAME_ID (Studio game id; found from the game's Studio page otherwise),
 * BGA_AUTH (session file; default ~/.bga-<game>-playwright/auth.json), HEADED=1 (show the browser).
 */
import {chromium} from '@playwright/test';
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const GAME = process.env.BGA_GAME ?? JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).name;
const STATE_DIR = path.join(os.homedir(), `.bga-${GAME}-playwright`);
const AUTH = process.env.BGA_AUTH ?? path.join(STATE_DIR, 'auth.json');
const BASE = 'https://studio.boardgamearena.com';
const [command, tableArg] = process.argv.slice(2);

if (!fs.existsSync(AUTH)) {
    console.error(`No Studio session at ${AUTH}: run npm run studio:login first.`);
    process.exit(1);
}

const browser = await chromium.launch({headless: !process.env.HEADED});
const context = await browser.newContext({storageState: AUTH, viewport: {width: 1400, height: 1000}});
const page = await context.newPage();

async function ensureLoggedIn() {
    if (await page.locator('input[type=password]').count()) {
        throw new Error('The Studio session expired: run npm run studio:login again.');
    }
}

/** The numeric Studio game id (lobby?game=<id>), cached next to the session. */
async function gameId() {
    if (process.env.BGA_GAME_ID) {
        return process.env.BGA_GAME_ID;
    }
    const cache = path.join(STATE_DIR, 'game-id');
    if (fs.existsSync(cache)) {
        return fs.readFileSync(cache, 'utf8').trim();
    }
    await page.goto(`${BASE}/studiogame?game=${GAME}`, {waitUntil: 'domcontentloaded'});
    await page.waitForTimeout(3000);
    await ensureLoggedIn();
    const html = await page.content();
    const id = (html.match(/lobby\?game=(\d+)/) ?? html.match(/[?&]game=(\d+)/))?.[1];
    if (!id) {
        throw new Error(`Could not find the Studio game id of ${GAME}: set BGA_GAME_ID.`);
    }
    fs.mkdirSync(STATE_DIR, {recursive: true});
    fs.writeFileSync(cache, id);
    return id;
}

async function create() {
    const id = await gameId();
    await page.goto(`${BASE}/lobby?game=${id}`, {waitUntil: 'domcontentloaded'});
    await ensureLoggedIn();
    const button = page.locator(`#joingame_create_${id}`);
    await button.waitFor({timeout: 30_000});
    await button.click();
    await page.waitForURL(/table=\d+/, {timeout: 60_000});
    return Number(page.url().match(/table=(\d+)/)[1]);
}

async function start(table) {
    // the plain /table?table=<id> redirects to the new lobby, which has no Express start
    await page.goto(`${BASE}/table?table=${table}&nr=true`, {waitUntil: 'domcontentloaded'});
    await ensureLoggedIn();
    const button = page.locator('#express_start');
    await button.waitFor({timeout: 30_000});
    await button.click();
    await page.waitForURL(new RegExp(`/(tableview|1/${GAME})`), {timeout: 90_000}).catch(() => {});
}

/** Express STOP (in-game menu, top right): ends the table so it doesn't stay open on Studio. */
async function stop(table) {
    const frame = await gameFrame(table);
    await frame.locator('#ingame_menu_wheel').click();
    await frame.locator('#ingame_menu_expresstop').waitFor({state: 'visible', timeout: 10_000});
    await frame.locator('#ingame_menu_expresstop').click();
    await page.waitForURL(/\/table\?table=/, {timeout: 60_000}).catch(() => {});
}

async function gameFrame(table) {
    await page.goto(`${BASE}/1/${GAME}?table=${table}`, {waitUntil: 'domcontentloaded'});
    const deadline = Date.now() + 90_000;
    let frame = null;
    while (!frame && Date.now() < deadline) {
        frame = page.frames().find(f => new RegExp(`/1/${GAME}\\?table=`).test(f.url()) && f !== page.mainFrame())
            ?? (new RegExp(`/1/${GAME}\\?table=`).test(page.url()) ? page.mainFrame() : null);
        if (!frame) {
            await page.waitForTimeout(250);
        }
    }
    await frame.waitForFunction(() => (window).gameui?.gamedatas?.gamestate !== undefined, null, {timeout: 90_000});
    return frame;
}

async function info(table) {
    const frame = await gameFrame(table);
    return frame.evaluate(() => {
        const g = (window).gameui;
        return {
            players: Object.values(g.gamedatas.players).map(p => ({id: Number(p.id), name: p.name})),
            state: g.gamedatas.gamestate.name,
            activePlayer: g.gamedatas.gamestate.active_player ? Number(g.gamedatas.gamestate.active_player) : null,
            actionType: g.gamedatas.gamestate.args?.action?.type ?? null,
        };
    });
}

try {
    let table = Number(tableArg);
    if (command === 'stop' && table) {
        await stop(table);
        console.log(`Stopped table ${table}`);
        process.exit(0);
    }
    if (command === 'run') {
        // create a table, run the Studio specs on it, always stop it afterwards
        table = await create();
        console.error(`Created table ${table}, starting it ...`);
        await start(table);
        fs.writeFileSync(path.join(STATE_DIR, 'table'), String(table));
        const extra = process.argv.slice(3);
        const result = spawnSync('npx', ['playwright', 'test', '--project=studio', ...extra],
            {cwd: ROOT, stdio: 'inherit', env: {...process.env, STUDIO_TABLE: String(table)}});
        await stop(table);
        console.error(`Stopped table ${table}`);
        process.exit(result.status ?? 1);
    }
    if (command === 'create') {
        table = await create();
        console.error(`Created table ${table}, starting it ...`);
        await start(table);
    } else if (command === 'start' && table) {
        await start(table);
    } else if (command !== 'info' || !table) {
        console.error('Usage: node scripts/studio-table.mjs run [playwright args] | create | start <table> | info <table> | stop <table>');
        process.exit(1);
    }
    const result = {table, url: `${BASE}/1/${GAME}?table=${table}`, ...(await info(table))};
    if (command !== 'info') {
        // the specs use this table when STUDIO_TABLE isn't set (tests/studio/studio.ts tableId)
        fs.writeFileSync(path.join(STATE_DIR, 'table'), String(table));
    }
    console.log(JSON.stringify(result, null, 1));
} catch (e) {
    await page.screenshot({path: path.join(STATE_DIR, 'studio-table-error.png')}).catch(() => {});
    console.error(`${e.message}\n(screenshot: ${path.join(STATE_DIR, 'studio-table-error.png')})`);
    process.exitCode = 1;
} finally {
    await browser.close();
}
