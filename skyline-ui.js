document.body.innerHTML = `
    <main>
        <header>
            <a href="index.html">← Games</a>
            <button id="sound" type="button" aria-pressed="true">Sound on</button>
            <div id="sound-togs"></div>
        </header>
        <p id="notice" role="status"></p>
        <section id="menu" class="panel">
            <div class="identity">
                <h1 id="game-title"></h1>
                <p class="hint" id="intro"></p>
            </div>
            <div id="choices" class="row">
                <button id="solo" class="primary" type="button">Play solo</button>
                <button id="host" type="button">Host on TV</button>
            </div>
            <form id="join" class="row">
                <label>Pilot name<input id="pilot" maxlength="16" autocomplete="nickname" data-save-name></label>
                <label>Room code<input id="code" maxlength="4" autocapitalize="characters" autocomplete="off"></label>
                <button type="submit">Join as controller</button>
            </form>
        </section>
        <section id="lobby" class="panel" hidden>
            <h2 id="join-title"></h2>
            <div id="join-info">
                <div id="qr" hidden></div>
                <div><p>Room code</p><strong id="room-code"></strong></div>
            </div>
            <p id="roster" class="hint arcade-roster"></p>
            <p id="lobby-hint" class="hint">Scan to join. Up to four pilots can fly together.</p>
        </section>
        <section id="brief" class="panel" hidden>
            <h2 id="brief-title">Ready to fly</h2>
            <p id="brief-roster" class="hint arcade-roster"></p>
            <form id="setup">
                <div class="row">
                    <label>Difficulty
                        <select id="difficulty">
                            <option value="1">1 · Easiest</option><option value="2">2</option><option value="3" selected>3 · Standard</option>
                            <option value="4">4</option><option value="5">5 · Hardest</option>
                        </select>
                    </label>
                    <label>Flight speed
                        <select id="speed"><option value="slow">Slow</option><option value="fast">Fast</option></select>
                    </label>
                </div>
                <p id="team-setup-hint" class="hint" hidden>Start with difficulty 1 to learn the timing. Difficulty 5 rewards center hits for crews of three or four.</p>
                <p class="hint">Press and release Space or the Bomb button to drop. Each pilot can have one bomb in the air at a time.</p>
                <div class="row"><button class="primary" type="submit">Start flight</button></div>
            </form>
        </section>
        <section id="run" hidden>
            <div id="screen-wrap">
                <canvas width="320" height="200" id="screen" aria-label="Skyline playfield"></canvas>
            </div>
            <div id="boards" class="arcade-boards" hidden></div>
            <p id="controller-name" class="arcade-controller-name" hidden></p>
            <div class="play-info"><p id="score"></p><p id="remaining"></p></div>
            <button id="bomb" class="primary" type="button">Drop bomb</button>
            <p id="run-hint" class="hint"></p>
        </section>
        <section id="result" class="panel" hidden>
            <h2 id="result-title"></h2>
            <p id="result-score"></p>
            <ol id="standings" class="arcade-scores" hidden></ol>
            <p id="result-hint" class="hint"></p>
            <div id="result-actions" class="row">
                <button id="next" class="primary" type="button">Next city</button>
                <button id="settings" type="button">Settings</button>
            </div>
        </section>
    </main>
`;
