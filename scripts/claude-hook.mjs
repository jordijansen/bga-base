#!/usr/bin/env node
/**
 * Claude Code hooks (configured in .claude/settings.json). Reads the hook event JSON on stdin.
 *
 *   pre   (PreToolUse Edit|Write)   blocks edits to the generated files modules/js/Game.js and <game>.css
 *   post  (PostToolUse Edit|Write)  checks the edited file: src/ts -> rollup build, src/scss -> sass build,
 *                                   modules/php / tests *.php -> php -l (typed class constants stripped for PHP < 8.3),
 *                                   *.jsonc -> JSONC syntax
 * Exit code 2 = blocked / failed: stderr is shown to Claude, which then fixes it.
 */
import {spawnSync} from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const ROOT = process.env.CLAUDE_PROJECT_DIR ?? path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const mode = process.argv[2];
const game = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf8')).name;

let event = {};
try {
    event = JSON.parse(fs.readFileSync(0, 'utf8') || '{}');
} catch {
    process.exit(0);
}
const file = event.tool_input?.file_path ?? event.tool_input?.path;
if (!file) {
    process.exit(0);
}
const rel = path.relative(ROOT, path.resolve(ROOT, file)).split(path.sep).join('/');
if (rel.startsWith('..')) {
    process.exit(0); // outside the project
}

function fail(message) {
    process.stderr.write(message.trim() + '\n');
    process.exit(2);
}

function run(command, args) {
    const result = spawnSync(command, args, {cwd: ROOT, encoding: 'utf8'});
    const output = `${result.stdout ?? ''}${result.stderr ?? ''}`.replace(/\x1b\[[0-9;]*m/g, '').trim();
    return {ok: result.status === 0, output};
}

if (mode === 'pre') {
    if (rel === 'modules/js/Game.js' || rel === `${game}.css`) {
        fail(`${rel} is generated (npm run build). Edit src/ts or src/scss instead.`);
    }
    process.exit(0);
}

if (mode === 'post') {
    if (rel.startsWith('src/ts/') && rel.endsWith('.ts')) {
        const result = run('npm', ['run', '--silent', 'build:ts']);
        if (!result.ok || /\(!\)|error/i.test(result.output)) {
            fail(`TypeScript build failed after editing ${rel}:\n${result.output.slice(-3000)}`);
        }
    } else if (rel.startsWith('src/scss/') && rel.endsWith('.scss')) {
        const result = run('npm', ['run', '--silent', 'build:scss']);
        if (!result.ok) {
            fail(`SCSS build failed after editing ${rel}:\n${result.output.slice(-3000)}`);
        }
    } else if ((rel.startsWith('modules/php/') || rel.startsWith('tests/')) && rel.endsWith('.php')) {
        let target = path.join(ROOT, rel);
        const source = fs.readFileSync(target, 'utf8');
        // BGA runs PHP 8.3+; strip typed class constants for older local PHP, and skip PHP 8.4-only syntax
        const old = !run('php', ['-r', 'exit(PHP_VERSION_ID >= 80300 ? 0 : 1);']).ok;
        if (old && /new [A-Za-z_\\]+\([^)]*\)->/.test(source)) {
            process.exit(0);
        }
        if (old) {
            target = path.join(os.tmpdir(), `claude-hook-${process.pid}.php`);
            fs.writeFileSync(target, source.replace(/const (int|string|array|bool|float) /g, 'const '));
        }
        const result = run('php', ['-l', target]);
        if (old) {
            fs.rmSync(target, {force: true});
        }
        if (!result.ok) {
            fail(`PHP syntax error in ${rel}:\n${result.output}`);
        }
        // whole modules/php (about 2 s): also catches callers broken by a changed signature
        if (rel.startsWith('modules/php/') && fs.existsSync(path.join(ROOT, 'vendor/bin/phpstan'))) {
            const stan = run('vendor/bin/phpstan', ['analyse', '--no-progress', '--error-format=raw', '--memory-limit=1G']);
            if (!stan.ok) {
                const errors = stan.output.split('\n').filter(line => line && !line.startsWith('Note:'))
                    .map(line => line.replace(ROOT + '/', '')).join('\n');
                fail(`PHPStan found errors after editing ${rel}:\n${errors.slice(-3000)}`);
            }
        }
    } else if (rel.endsWith('.jsonc')) {
        const ts = (await import(path.join(ROOT, 'node_modules/typescript/lib/typescript.js'))).default;
        const parsed = ts.parseConfigFileTextToJson(rel, fs.readFileSync(path.join(ROOT, rel), 'utf8'));
        if (parsed.error) {
            fail(`Invalid JSONC in ${rel}: ${ts.flattenDiagnosticMessageText(parsed.error.messageText, '\n')}`);
        }
    }
    process.exit(0);
}
