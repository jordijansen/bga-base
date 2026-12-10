#!/usr/bin/env node
/**
 * Deploys the project to BGA Studio over SFTP (Studio has no rsync). Uploads only files changed since the last
 * deploy (sha1 manifest, kept outside the project in ~/.bga-deploy/<game>.json, because every project file is synced),
 * and deletes remote files that were deployed before but no longer exist locally.
 *
 *   node scripts/deploy.mjs            upload changed files (npm run deploy builds first)
 *   node scripts/deploy.mjs --watch    keep running and upload on every change (run the build watchers next to it)
 *   node scripts/deploy.mjs --all      upload everything (ignores the manifest)
 *   node scripts/deploy.mjs --prune    also delete remote files that don't exist locally (e.g. the Studio template files)
 *   node scripts/deploy.mjs --dry-run  only print what would happen
 *
 * Connection (env vars override ~/.bga-studio.json, which overrides the defaults):
 *   BGA_SFTP_USER (default: your OS user name), BGA_SFTP_HOST (1.studio.boardgamearena.com), BGA_SFTP_PORT (2022),
 *   BGA_SFTP_KEY (~/.ssh/boardgamearena). ~/.bga-studio.json: {"user": "...", "host": "...", "port": 2022, "key": "..."}
 * The remote folder is the game name: package.json "name" (or BGA_GAME).
 */
import {spawnSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const args = new Set(process.argv.slice(2));
const DRY = args.has('--dry-run');

// never uploaded: tooling, local state, and the files Studio manages itself (read-only there)
const EXCLUDED_DIRS = new Set(['node_modules', 'vendor', '.git', '.idea', '.claude', 'misc', 'scripts', 'playwright-report', 'test-results', 'high-res-img']);
const EXCLUDED_FILES = new Set(['.DS_Store', '_ide_helper.php', 'bga-framework.d.ts', 'composer.json', 'composer.lock', 'phpstan.neon']);

function readJson(file, fallback) {
    try {
        return JSON.parse(fs.readFileSync(file, 'utf8'));
    } catch {
        return fallback;
    }
}

const userConfig = readJson(path.join(os.homedir(), '.bga-studio.json'), {});
const config = {
    user: process.env.BGA_SFTP_USER ?? userConfig.user ?? os.userInfo().username,
    host: process.env.BGA_SFTP_HOST ?? userConfig.host ?? '1.studio.boardgamearena.com',
    port: Number(process.env.BGA_SFTP_PORT ?? userConfig.port ?? 2022),
    key: (process.env.BGA_SFTP_KEY ?? userConfig.key ?? '~/.ssh/boardgamearena').replace(/^~/, os.homedir()),
    game: process.env.BGA_GAME ?? readJson(path.join(ROOT, 'package.json'), {}).name,
};
if (!config.game) {
    throw new Error('No game name: set "name" in package.json or BGA_GAME');
}
const MANIFEST = path.join(os.homedir(), '.bga-deploy', `${config.game}.json`);

/** Every deployable file, relative to the project root with '/' separators. */
function localFiles(dir = ROOT, prefix = '') {
    const result = [];
    for (const entry of fs.readdirSync(dir, {withFileTypes: true})) {
        const rel = prefix + entry.name;
        if (entry.isDirectory()) {
            if (!EXCLUDED_DIRS.has(entry.name)) {
                result.push(...localFiles(path.join(dir, entry.name), rel + '/'));
            }
        } else if (entry.isFile() && !EXCLUDED_FILES.has(entry.name)) {
            result.push(rel);
        }
    }
    return result;
}

function hash(rel) {
    return createHash('sha1').update(fs.readFileSync(path.join(ROOT, rel))).digest('hex');
}

const quote = (p) => `"${p.replace(/"/g, '\\"')}"`;

/** Runs sftp commands in one session. Commands prefixed with '-' may fail without aborting the batch. */
function sftp(commands, {quiet = false} = {}, attempt = 1) {
    const result = spawnSync('sftp', [
        '-q', '-b', '-', '-P', String(config.port), '-i', config.key,
        '-o', 'BatchMode=yes', '-o', 'ConnectTimeout=20',
        `${config.user}@${config.host}`,
    ], {input: commands.join('\n') + '\n', encoding: 'utf8'});
    // Studio sometimes drops a connection opened right after another one: wait and retry
    if (result.status === 255 && attempt < 4) {
        spawnSync('sleep', [String(2 * attempt)]);
        return sftp(commands, {quiet}, attempt + 1);
    }
    if (result.status !== 0) {
        throw new Error(`sftp failed (${result.status}): ${(result.stderr || result.stdout).trim()}`);
    }
    if (!quiet && result.stderr.trim()) {
        console.warn(result.stderr.trim());
    }
    return result.stdout;
}

/** Remote files under the game folder (one sftp session per directory level). */
function remoteFiles() {
    const files = [];
    let dirs = [''];
    while (dirs.length) {
        const output = sftp(dirs.map(dir => `-ls -la ${quote(`${config.game}/${dir}`)}`), {quiet: true});
        const next = [];
        let current = null;
        for (const line of output.split('\n')) {
            const command = line.match(/^sftp> -?ls -la "(.*)"$/);
            if (command) {
                current = command[1].slice(config.game.length + 1);
                continue;
            }
            const entry = line.match(/^([d-])\S+\s+\d+\s+\S+\s+\S+\s+\d+\s+\S+\s+\d+\s+\S+\s+(.+)$/);
            if (!entry || current === null || entry[2] === '.' || entry[2] === '..') {
                continue;
            }
            const rel = current + entry[2];
            if (entry[1] === 'd') {
                next.push(rel + '/');
            } else {
                files.push(rel);
            }
        }
        dirs = next;
    }
    return files;
}

function deploy({all = false, prune = false} = {}) {
    const manifest = all ? {} : readJson(MANIFEST, {});
    const files = localFiles();
    const hashes = Object.fromEntries(files.map(rel => [rel, hash(rel)]));
    const changed = files.filter(rel => manifest[rel] !== hashes[rel]);
    const deleted = Object.keys(manifest).filter(rel => !(rel in hashes));
    if (prune) {
        const local = new Set(files);
        for (const rel of remoteFiles()) {
            const top = rel.split('/')[0];
            const name = path.basename(rel);
            if (!local.has(rel) && !deleted.includes(rel) && !EXCLUDED_FILES.has(name) && !EXCLUDED_DIRS.has(top) && top !== 'img') {
                deleted.push(rel);
            }
        }
    }

    if (!changed.length && !deleted.length) {
        console.log(`${config.game}: up to date`);
        return;
    }
    changed.forEach(rel => console.log(`  put ${rel}`));
    deleted.forEach(rel => console.log(`  rm  ${rel}`));
    if (DRY) {
        console.log(`${config.game}: dry run, ${changed.length} to upload, ${deleted.length} to delete`);
        return;
    }

    const dirs = [...new Set(changed.flatMap(rel => {
        const parts = rel.split('/').slice(0, -1);
        return parts.map((_, i) => parts.slice(0, i + 1).join('/'));
    }))].sort();
    sftp([
        ...dirs.map(dir => `-mkdir ${quote(`${config.game}/${dir}`)}`),
        ...changed.map(rel => `put ${quote(path.join(ROOT, rel))} ${quote(`${config.game}/${rel}`)}`),
        ...deleted.map(rel => `-rm ${quote(`${config.game}/${rel}`)}`),
        // folders left without files by the deletions (deepest first); folders that exist locally are kept
        ...[...new Set(deleted.flatMap(rel => {
            const parts = rel.split('/').slice(0, -1);
            return parts.map((_, i) => parts.slice(0, i + 1).join('/'));
        }))].filter(dir => !fs.existsSync(path.join(ROOT, dir)))
            .sort((a, b) => b.length - a.length).map(dir => `-rmdir ${quote(`${config.game}/${dir}`)}`),
    ]);

    const next = {...manifest};
    changed.forEach(rel => next[rel] = hashes[rel]);
    deleted.forEach(rel => delete next[rel]);
    fs.mkdirSync(path.dirname(MANIFEST), {recursive: true});
    fs.writeFileSync(MANIFEST, JSON.stringify(next, null, 1));
    console.log(`${config.game}: uploaded ${changed.length}, deleted ${deleted.length} (${new Date().toLocaleTimeString()})`);
}

deploy({all: args.has('--all'), prune: args.has('--prune')});

if (args.has('--watch')) {
    console.log(`Watching ${ROOT} ...`);
    let timer = null;
    fs.watch(ROOT, {recursive: true}, (event, file) => {
        const rel = (file ?? '').split(path.sep).join('/');
        if (rel.split('/').some(part => EXCLUDED_DIRS.has(part)) || EXCLUDED_FILES.has(path.basename(rel))) {
            return;
        }
        clearTimeout(timer);
        timer = setTimeout(() => {
            try {
                deploy();
            } catch (e) {
                console.error(e.message);
            }
        }, 400);
    });
}
