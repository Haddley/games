// Screen-space rules for the one-button bomber. Canvas and room transport live in skyline-landing.js.
const CityBomber = (() => {
    const WIDTH = 320;
    const HEIGHT = 200;
    const GROUND = 185;
    const FLOOR = 8;
    const LEFT = 12;
    const RIGHT = 308;
    const STANDARD_DROP = 8;
    const TEAM_DROP = [11, 15, 17, 18];
    const DIFFICULTY_DROP = [-4, -2, 0, 1, 2];
    const LANDING_SPEED = 48;

    function city({ difficulty, seed, stage, crewSize }) {
        let random = (seed + 137 * stage) >>> 0;
        const next = () => {
            random = (Math.imul(random, 1664525) + 1013904223) >>> 0;
            return random / 4294967296;
        };
        const height = 3 + difficulty + Math.min(3, stage - 1);
        const extraFloors = [0, 2, 4, 7][crewSize - 1];
        return Array.from({ length: 15 }, (_, index) => {
            const x = 18 + index * 19;
            const tree = index % 5 === 0;
            const falloff = Math.abs(7 - index) > 5 ? 2 : 0;
            const floors = tree ? 2 : Math.min(15, Math.max(2, height + Math.floor(next() * 4) - falloff - 2) + extraFloors);
            return { x, width: tree ? 9 : 16, floors, tree, palette: Math.floor(next() * 4) };
        });
    }

    function create({ difficulty = 3, fast = false, seed = 1, stage = 1, score = 0, buildings, slot = 0, crewSize = 1, team = false } = {}) {
        const cooperativeCrew = team ? crewSize : 1;
        const precisionBombs = cooperativeCrew >= 3 && difficulty === 5;
        const teamDescent = TEAM_DROP[cooperativeCrew - 1] + DIFFICULTY_DROP[difficulty - 1]
            - Number(precisionBombs && cooperativeCrew === 3);
        return { difficulty, fast, seed, stage, score, team,
            bombDamage: cooperativeCrew > 1 ? 2 : 3, precisionBombs,
            bombSpeed: cooperativeCrew === 4 && !fast ? 210 : 220,
            descent: team ? Math.round(teamDescent * (fast ? .7 : 1)) : STANDARD_DROP,
            buildings: buildings || city({ difficulty, seed, stage, crewSize: cooperativeCrew }),
            x: LEFT + slot * 34, y: 22, direction: 1,
            phase: 'flying', bomb: null, blast: null, time: 0, passes: 0 };
    }

    function drop(game) {
        if (game.phase !== 'flying' || game.bomb) return false;
        game.bomb = { x: game.x, y: game.y + 5 };
        return true;
    }

    function centerHit(building, x) {
        return Math.abs(x - building.x) <= building.width / 5;
    }

    function stepBomb(game, dt) {
        game.time += dt;
        if (game.blast && (game.blast.age += dt) > .44) game.blast = null;
        if (game.phase !== 'flying') return null;

        const bomb = game.bomb;
        if (bomb) {
            bomb.y += game.bombSpeed * dt;
            const building = game.buildings.find(b => b.floors && Math.abs(bomb.x - b.x) <= b.width / 2 + 1);
            if ((building && bomb.y >= GROUND - building.floors * FLOOR) || bomb.y >= GROUND) {
                game.blast = { x: bomb.x, y: Math.min(bomb.y, GROUND - 2), age: 0 };
                game.bomb = null;
                if (building) {
                    const damage = Math.min(game.precisionBombs && !centerHit(building, bomb.x) ? 1 : game.bombDamage, building.floors);
                    building.floors -= damage;
                    game.score += 10 * damage + (building.floors ? 0 : 20);
                    return 'hit';
                }
                return 'miss';
            }
        }

        return null;
    }

    function stepPlane(game, dt) {
        if (game.phase !== 'flying') return null;
        game.x += (game.fast ? 150 : 103) * dt * game.direction;
        if (game.x >= RIGHT || game.x <= LEFT) {
            game.x = Math.max(LEFT, Math.min(RIGHT, game.x));
            game.direction *= -1;
            game.y += game.descent;
            game.passes++;
        }
        // Once the last obstacle is down, any flight — solo or team — starts
        // its landing approach straight away instead of waiting to descend to
        // the runway one pass at a time.
        const runwayClear = game.buildings.every(b => !b.floors);
        if (runwayClear) game.y += LANDING_SPEED * dt;
        const collision = game.buildings.some(b => b.floors && Math.abs(game.x - b.x) < b.width / 2 + 7
            && game.y + 4 >= GROUND - b.floors * FLOOR);
        if (collision || (game.y + 4 >= GROUND && !runwayClear)) {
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
        return null;
    }

    function step(game, dt) {
        if (dt <= 0) return null;
        const bombEvent = stepBomb(game, dt);
        return stepPlane(game, dt) || bombEvent;
    }

    function stepTeam(planes, dt) {
        if (dt <= 0) return [];
        return [...planes.map(plane => stepBomb(plane, dt)), ...planes.map(plane => stepPlane(plane, dt))].filter(Boolean);
    }

    function teamCleared(planes) {
        return planes.length > 0 && planes.every(plane => plane.phase === 'landed');
    }

    return { create, drop, centerHit, step, stepTeam, teamCleared, WIDTH, HEIGHT, GROUND, FLOOR };
})();
if (typeof module !== 'undefined') module.exports = CityBomber;
