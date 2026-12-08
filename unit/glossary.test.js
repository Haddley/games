// Unit tests for Glossary: the vote-share scorer, and the invented-word list itself.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const HTML = fs.readFileSync(path.join(ROOT, 'glossary.html'), 'utf8');

const POT = (() => {
    const m = HTML.match(/const POT = (\d+);/);
    assert.ok(m, 'could not read POT from glossary.html');
    return Number(m[1]);
})();

const sharePoints = (() => {
    const start = HTML.indexOf('function sharePoints(');
    assert.ok(start >= 0, 'could not find sharePoints in glossary.html');
    let i = HTML.indexOf('{', start), depth = 0;
    for (; i < HTML.length; i++) {
        if (HTML[i] === '{') depth++;
        else if (HTML[i] === '}') { depth--; if (depth === 0) break; }
    }
    return new Function('POT', HTML.slice(start, i + 1) + '\nreturn sharePoints;')(POT);
})();

const WORDS = (() => {
    const m = HTML.match(/const WORDS = \[([\s\S]*?)\n\];/);
    assert.ok(m, 'could not find WORDS in glossary.html');
    return [...m[1].matchAll(/\['([^']+)',\s*'([^']+)'\]/g)].map(x => ({ word: x[1], phon: x[2] }));
})();

test('a unanimous vote pays the whole pot', () => {
    assert.strictEqual(sharePoints(4, 4), POT);
});

test('votes are worth a share of those cast', () => {
    assert.strictEqual(sharePoints(2, 4), Math.round(POT / 2));
    assert.strictEqual(sharePoints(1, 4), Math.round(POT / 4));
    // and the shares of every entry add up to at most one pot
    const shares = [2, 1, 1].map(v => sharePoints(v, 4));
    assert.ok(shares.reduce((a, b) => a + b, 0) <= POT);
});

test('no votes, or no voters, scores nothing rather than dividing by zero', () => {
    assert.strictEqual(sharePoints(0, 0), 0);
    assert.strictEqual(sharePoints(0, 5), 0);
    assert.strictEqual(sharePoints(3, 0), 0);
});

test('a lone voter still pays in full', () => {
    assert.strictEqual(sharePoints(1, 1), POT);
});

test('the word list is clean enough to build a game on', () => {
    assert.ok(WORDS.length >= 30, `only ${WORDS.length} words`);
    const seen = new Set();
    for (const { word, phon } of WORDS) {
        assert.match(word, /^[a-z]+$/, `"${word}" should be lowercase letters only`);
        assert.ok(!seen.has(word), `"${word}" appears twice`);
        seen.add(word);
        assert.ok(phon && phon.length >= 2, `"${word}" has no phonetic respelling`);
        // the blank space the game needs: a word nobody can look up
        assert.ok(!/[^a-zA-Z\-]/.test(phon), `"${phon}" has odd characters`);
    }
});
