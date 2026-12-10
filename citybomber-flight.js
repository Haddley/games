// Screen-space rules for the one-button bomber. Canvas and room transport live in citybomber.js.
const CityBomber = (() => {
    const WIDTH = 320;
    const HEIGHT = 200;
    const GROUND = 185;
    const FLOOR = 8;
    const LEFT = 12;
    const RIGHT = 308;
    const DROP = 8;

    function create({ difficulty = 3, fast = false, seed = 1, stage = 1, score = 0 } = {}) {
        let random = (seed + 137 * stage) >>> 0;
        const next = () => {
            random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
            return random / 4294967296;
        };
        const height = 3 + difficulty + Math.min(3, stage - 1);
        const buildings = Array.from({ length: 15 }, (_, index) => {
            const x = 18 + index * 19;
            const tree = index % 5 === 0;
            const falloff = Math.abs(7 - index) > 5 ? 2 : 0;
            const floors = tree ? 2 : Math.max(2, height + Math.floor(next() * 4) - falloff - 2);
            return { x, width: tree ? 9 : 16, floors, tree, palette: Math.floor(next() * 4) };
        });
        return { difficulty, fast, seed, stage, score, buildings, x: LEFT, y: 22, direction: 1,
            phase: 'flying', bomb: null, blast: null, time: 0, passes: 0 };
    }

    function drop(game) {
        if (game.phase !== 'flying' || game.bomb) return false;
        game.bomb = { x: game.x, y: game.y + 5 };
        return true;
    }

    function step(game, dt) {
        if (dt <= 0) return null;
        game.time += dt;
        if (game.blast && (game.blast.age += dt) > .44) game.blast = null;
        if (game.phase !== 'flying') return null;

        let event = null;
        const bomb = game.bomb;
        if (bomb) {
            bomb.y += 220 * dt;
            const building = game.buildings.find(b => b.floors && Math.abs(bomb.x - b.x) <= b.width / 2 + 1);
            if ((building && bomb.y >= GROUND - building.floors * FLOOR) || bomb.y >= GROUND) {
                game.blast = { x: bomb.x, y: Math.min(bomb.y, GROUND - 2), age: 0 };
                game.bomb = null;
                if (building) {
                    const damage = Math.min(3, building.floors);
                    building.floors -= damage;
                    game.score += 10 * damage + (building.floors ? 0 : 20);
                    event = 'hit';
                } else event = 'miss';
            }
        }

        game.x += (game.fast ? 150 : 103) * dt * game.direction;
        if (game.x >= RIGHT || game.x <= LEFT) {
            game.x = Math.max(LEFT, Math.min(RIGHT, game.x));
            game.direction *= -1;
            game.y += DROP;
            game.passes++;
        }
        const collision = game.buildings.some(b => b.floors && Math.abs(game.x - b.x) < b.width / 2 + 7
            && game.y + 4 >= GROUND - b.floors * FLOOR);
        if (collision || (game.y + 4 >= GROUND && game.buildings.some(b => b.floors))) {
            game.phase = 'crash';
            game.blast = { x: game.x, y: game.y, age: 0 };
            return 'crash';
        }
        if (game.y + 4 >= GROUND) {
            game.y = GROUND - 4;
            game.phase = 'landed';
            game.score += 500;
            return 'land';
        }
        return event;
    }

    return { create, drop, step, WIDTH, HEIGHT, GROUND, FLOOR };
})();
if (typeof module !== 'undefined') module.exports = CityBomber;
