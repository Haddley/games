// Unit tests for Splitsville's one piece of real maths: the inverted scorer.
// `splitPoints` is sliced out of splitsville.html so the tests fail if the game's own copy drifts.
const { test } = require('node:test');
const assert = require('node:assert');
const fs = require('fs');
const path = require('path');

const ROOT = path.join(__dirname, '..');
const HTML = fs.readFileSync(path.join(ROOT, 'splitsville.html'), 'utf8');

const POT = (() => {
    const m = HTML.match(/const POT = (\d+);/);
    assert.ok(m, 'could not read POT from splitsville.html');
    return Number(m[1]);
})();

const splitPoints = (() => {
    const start = HTML.indexOf('function splitPoints(');
    assert.ok(start >= 0, 'could not find splitPoints in splitsville.html');
    let i = HTML.indexOf('{', start), depth = 0;
    for (; i < HTML.length; i++) {
        if (HTML[i] === '{') depth++;
        else if (HTML[i] === '}') { depth--; if (depth === 0) break; }
    }
    const src = HTML.slice(start, i + 1) + `\nreturn splitPoints;`;
    return new Function('POT', src)(POT);
})();

test('a perfect split pays the whole pot', () => {
    assert.strictEqual(splitPoints(3, 3), POT);
    assert.strictEqual(splitPoints(4, 4), POT);
    assert.strictEqual(splitPoints(1, 1), POT);
});

test('unanimity pays nothing — agreement is the failure state', () => {
    assert.strictEqual(splitPoints(5, 0), 0);
    assert.strictEqual(splitPoints(0, 5), 0);
    assert.strictEqual(splitPoints(8, 0), 0);
});

test('closeness to the middle is the only measure', () => {
    // an odd room can at best be one vote off centre
    assert.strictEqual(splitPoints(3, 2), Math.round(POT * (1 - 1 / 5)));
    assert.strictEqual(splitPoints(2, 3), splitPoints(3, 2), 'symmetric');
    assert.strictEqual(splitPoints(4, 1), Math.round(POT * (1 - 3 / 5)));
    // and it is monotonic: closer is always worth more
    assert.ok(splitPoints(3, 2) > splitPoints(4, 1));
    assert.ok(splitPoints(4, 1) > splitPoints(5, 0));
});

test('a statement nobody voted on scores nothing rather than dividing by zero', () => {
    assert.strictEqual(splitPoints(0, 0), 0);
});

test('the maximum sits inside a phone-sized room', () => {
    // 3-8 players means at most 7 voters on someone else's statement
    for (let yes = 0; yes <= 7; yes++) {
        const pts = splitPoints(yes, 7 - yes);
        assert.ok(pts >= 0 && pts <= POT, `${yes}-${7 - yes} gave ${pts}`);
    }
    assert.strictEqual(splitPoints(3, 4), Math.round(POT * (1 - 1 / 7)));
});
