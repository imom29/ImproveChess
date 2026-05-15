/**
 * Main Application - ties everything together
 */
class ChessApp {
    constructor() {
        this.game = new Chess();
        this.engine = new StockfishEngine();
        this.boardUI = new BoardUI(document.getElementById('board'));
        this.sound = new SoundManager();

        this.playerColor = Chess.WHITE;
        this.botLevel = 5;
        this.botName = 'Medium';
        this.botElo = '1200';
        this.isThinking = false;
        this.clockInterval = null;
        this.playerTime = 600;
        this.opponentTime = 600;
        this.gameActive = false;
        this.selectedDiffBtn = null;
        this.selectedColorBtn = 'white';
        this.hintMode = false;
        this.hintEngine = null;
        this.learnMode = false;
        this.learnOpening = null;
        this.learnMoveIndex = 0;
        this.learnColor = 'white';
        this.learnPhase = 'book'; // 'book' or 'continuation'
        this.learnContMoves = []; // top moves from stockfish
        this.learnContEngine = null;
        this.learnContCount = 0; // how many continuation rounds played

        window.chessApp = this;
        this._setupStartScreen();
        this._setupGameControls();
        this._setupCallbacks();
    }

    _setupStartScreen() {
        const diffBtns = document.querySelectorAll('.difficulty-btn');
        diffBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                diffBtns.forEach(b => b.classList.remove('selected'));
                btn.classList.add('selected');
                this.botLevel = parseInt(btn.dataset.level);
                this.botName = btn.querySelector('.bot-name').textContent;
                this.botElo = btn.dataset.elo;
                this.selectedDiffBtn = btn;
            });
        });
        // Default select Medium
        diffBtns[2].click();

        const colorBtns = document.querySelectorAll('.color-btn');
        colorBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                colorBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.selectedColorBtn = btn.dataset.color;
            });
        });

        document.getElementById('play-btn').addEventListener('click', () => this._startGame());
        document.getElementById('learn-btn').addEventListener('click', () => this._showLearnScreen());
        this._setupLearnScreen();
    }

    _setupGameControls() {
        document.getElementById('btn-flip').addEventListener('click', () => {
            this.boardUI.flip();
            this.boardUI.render(this.game);
        });
        document.getElementById('btn-hint').addEventListener('click', () => this._toggleHintMode());
        document.getElementById('btn-takeback').addEventListener('click', () => this._takeback());
        document.getElementById('btn-resign').addEventListener('click', () => this._resign());
        document.getElementById('btn-newgame').addEventListener('click', () => this._goToStart());
        document.getElementById('btn-draw').addEventListener('click', () => {
            // Simple draw - check if position is drawable
            const draw = this.game.isDraw();
            if (draw) {
                this._endGame(null, draw);
            }
        });
        document.getElementById('btn-rematch').addEventListener('click', () => this._startGame());
        document.getElementById('btn-newgame-modal').addEventListener('click', () => this._goToStart());
        document.getElementById('btn-analysis').addEventListener('click', () => this._startAnalysis());
    }

    _setupCallbacks() {
        this.boardUI.onMove = (from, to, promotion) => {
            this._playerMove(from, to, promotion);
        };
        this.boardUI.onPromotionNeeded = (from, to, callback) => {
            this._showPromotionDialog(from, to, callback);
        };
    }

    _renderDefaultSidePanel() {
        const panel = document.querySelector('.side-panel');
        if (!panel) return;
        panel.innerHTML = `
            <div class="moves-panel">
                <div class="moves-header">
                    <div>
                        <span class="panel-eyebrow">Move list</span>
                        <h3>Current game</h3>
                    </div>
                    <span class="panel-status">Live</span>
                </div>
                <div class="moves-list" id="moves-list"></div>
            </div>
            <div class="game-controls">
                <button class="ctrl-btn" id="btn-flip" title="Flip Board">
                    <span class="ctrl-label">Flip board</span>
                    <span class="ctrl-meta">Switch perspective</span>
                </button>
                <button class="ctrl-btn" id="btn-hint" title="Toggle Hints">
                    <span class="ctrl-label">Hints</span>
                    <span class="ctrl-meta">Show best move</span>
                </button>
                <button class="ctrl-btn" id="btn-takeback" title="Takeback">
                    <span class="ctrl-label">Takeback</span>
                    <span class="ctrl-meta">Undo both moves</span>
                </button>
                <button class="ctrl-btn" id="btn-draw" title="Offer Draw">
                    <span class="ctrl-label">Draw</span>
                    <span class="ctrl-meta">Claim if available</span>
                </button>
                <button class="ctrl-btn ctrl-btn-danger" id="btn-resign" title="Resign">
                    <span class="ctrl-label">Resign</span>
                    <span class="ctrl-meta">End the game</span>
                </button>
                <button class="ctrl-btn ctrl-btn-primary" id="btn-newgame" title="New Game">
                    <span class="ctrl-label">New game</span>
                    <span class="ctrl-meta">Return to setup</span>
                </button>
            </div>
        `;
    }

    _startGame() {
        // Determine color
        let color = this.selectedColorBtn;
        if (color === 'random') color = Math.random() < 0.5 ? 'white' : 'black';
        this.playerColor = color === 'white' ? Chess.WHITE : Chess.BLACK;

        this.game.reset();
        this.engine.setDifficulty(this.botLevel);
        this.boardUI.playerColor = this.playerColor;
        this.boardUI.setFlipped(this.playerColor === Chess.BLACK);
        this.boardUI.lastMoveFrom = -1;
        this.boardUI.lastMoveTo = -1;
        this.boardUI.selectedSq = -1;
        this.boardUI.legalSquares = [];
        this.boardUI.interactive = true;
        this.isThinking = false;
        this.gameActive = true;

        // Clocks
        this.playerTime = 600;
        this.opponentTime = 600;
        this._stopClock();

        // UI
        this._renderDefaultSidePanel();
        this._setupGameControls();
        document.getElementById('bot-name').textContent = `Stockfish ${this.botName}`;
        document.getElementById('bot-rating').textContent = `(${this.botElo})`;
        document.getElementById('moves-list').innerHTML = '';
        document.getElementById('gameover-modal').classList.add('hidden');
        document.getElementById('promotion-modal').classList.add('hidden');
        this._updateCaptured();
        this._updateClocks();

        // Switch screen
        document.getElementById('start-screen').classList.remove('active');
        document.getElementById('game-screen').classList.add('active');

        this.boardUI._buildBoard();
        this.boardUI._setupDrag();
        this.boardUI.render(this.game);

        // If player is black, engine moves first
        if (this.playerColor === Chess.BLACK) {
            this.boardUI.interactive = false;
            this._startClock('opponent');
            setTimeout(() => this._engineMove(), 500);
        } else {
            this._startClock('player');
            this._requestHint();
        }
    }

    _playerMove(from, to, promotion) {
        if (!this.gameActive || this.isThinking) return;
        if (this.game.turn !== this.playerColor) return;

        const result = this.game.makeMove(from, to, promotion || undefined);
        if (!result) {
            this.sound.illegal();
            return;
        }

        this._playMoveSound(result);
        this._clearArrow();
        this.boardUI.setLastMove(from, to);
        this.boardUI.render(this.game);
        this._addMoveToList(result.san);
        this._updateCaptured();

        // Check game over
        const status = this.game.isGameOver();
        if (status.over) {
            this._endGame(status.winner, status.reason);
            return;
        }

        // Switch clock and let engine play
        this._startClock('opponent');
        this.boardUI.interactive = false;
        this.isThinking = true;
        setTimeout(() => this._engineMove(), 300);
    }

    _engineMove() {
        if (!this.gameActive) return;
        const fen = this.game.fen();
        this.engine.getBestMove(fen, (bestMove) => {
            if (!this.gameActive) return;
            this.isThinking = false;

            // Parse UCI move (e.g. "e2e4", "e7e8q")
            const from = this.game._parseSq(bestMove.substring(0, 2));
            const to = this.game._parseSq(bestMove.substring(2, 4));
            const promotion = bestMove.length > 4 ? bestMove[4] : undefined;

            const result = this.game.makeMove(from, to, promotion);
            if (!result) {
                console.error('Engine made illegal move:', bestMove);
                return;
            }

            this._playMoveSound(result);
            this.boardUI.setLastMove(from, to);
            this.boardUI.render(this.game);
            this._addMoveToList(result.san);
            this._updateCaptured();

            const status = this.game.isGameOver();
            if (status.over) {
                this._endGame(status.winner, status.reason);
                return;
            }

            this._startClock('player');
            this.boardUI.interactive = true;
            this._requestHint();
        });
    }

    _playMoveSound(result) {
        if (result.castle) this.sound.castle();
        else if (result.captured) this.sound.capture();
        else if (result.san.includes('+')) this.sound.check();
        else if (result.promotion) this.sound.promote();
        else this.sound.move();
    }

    // === Hint Mode (Analysis Mode) ===
    _toggleHintMode() {
        this.hintMode = !this.hintMode;
        const btn = document.getElementById('btn-hint');
        btn.classList.toggle('hint-active', this.hintMode);
        if (this.hintMode) {
            if (!this.hintEngine) {
                this.hintEngine = new StockfishEngine();
                this.hintEngine.skillLevel = 20;
                this.hintEngine.depth = 12;
            }
            this._requestHint();
        } else {
            this._clearArrow();
        }
    }

    _requestHint() {
        if (!this.hintMode || !this.gameActive) return;
        if (this.game.turn !== this.playerColor) return;
        this._clearArrow();
        const fen = this.game.fen();
        if (!this.hintEngine) {
            this.hintEngine = new StockfishEngine();
            this.hintEngine.skillLevel = 20;
            this.hintEngine.depth = 12;
        }
        // Wait briefly for engine to be ready if just created
        const doRequest = () => {
            if (!this.hintMode || !this.gameActive) return;
            if (this.game.turn !== this.playerColor) return;
            this.hintEngine.getBestMove(fen, (bestMove) => {
                if (!this.hintMode || !this.gameActive) return;
                if (this.game.turn !== this.playerColor) return;
                if (!bestMove || bestMove === '(none)') return;
                const from = this.game._parseSq(bestMove.substring(0, 2));
                const to = this.game._parseSq(bestMove.substring(2, 4));
                this._drawArrow(from, to);
            });
        };
        if (this.hintEngine.ready) {
            doRequest();
        } else {
            setTimeout(doRequest, 1000);
        }
    }

    _drawArrow(fromSq, toSq) {
        this._drawArrows([{ from: fromSq, to: toSq, color: 'rgba(0, 130, 255, 0.8)' }]);
    }

    _drawArrows(arrows) {
        const svg = document.getElementById('arrow-svg');
        if (!svg) return;
        const board = document.getElementById('board');
        const bw = board.offsetWidth;
        const bh = board.offsetHeight;
        svg.setAttribute('width', bw);
        svg.setAttribute('height', bh);
        svg.style.width = bw + 'px';
        svg.style.height = bh + 'px';
        const size = bw / 8;

        const getCoords = (sq) => {
            let r = Math.floor(sq / 8);
            let c = sq % 8;
            if (this.boardUI.flipped) { r = 7 - r; c = 7 - c; }
            return { x: c * size + size / 2, y: r * size + size / 2 };
        };

        let defs = '<defs>';
        let lines = '';
        arrows.forEach((arrow, i) => {
            const from = getCoords(arrow.from);
            const to = getCoords(arrow.to);
            const dx = to.x - from.x;
            const dy = to.y - from.y;
            const len = Math.sqrt(dx * dx + dy * dy);
            if (len === 0) return;
            const shortenBy = size * 0.3;
            const toX = to.x - (dx / len) * shortenBy;
            const toY = to.y - (dy / len) * shortenBy;
            const markerId = `arrowhead-${i}`;
            const opacity = arrow.opacity || 1;
            const width = arrow.width || (size * 0.2);

            defs += `
                <marker id="${markerId}" markerWidth="4" markerHeight="4"
                    refX="2" refY="2" orient="auto">
                    <polygon points="0 0, 4 2, 0 4" fill="${arrow.color}" opacity="${opacity}"/>
                </marker>`;
            lines += `
                <line x1="${from.x}" y1="${from.y}" x2="${toX}" y2="${toY}"
                    stroke="${arrow.color}" stroke-width="${width}"
                    stroke-linecap="round" opacity="${opacity}"
                    marker-end="url(#${markerId})" />`;
        });
        defs += '</defs>';
        svg.innerHTML = defs + lines;
    }

    _clearArrow() {
        const svg = document.getElementById('arrow-svg');
        if (svg) svg.innerHTML = '';
    }

    _addMoveToList(san) {
        const movesList = document.getElementById('moves-list');
        const moveNum = this.game.moveList.length;
        const isWhite = moveNum % 2 === 1;

        if (isWhite) {
            const row = document.createElement('div');
            row.className = 'move-row';
            const numEl = document.createElement('span');
            numEl.className = 'move-number';
            numEl.textContent = Math.ceil(moveNum / 2) + '.';
            const wCell = document.createElement('span');
            wCell.className = 'move-cell active-move';
            wCell.textContent = san;
            row.appendChild(numEl);
            row.appendChild(wCell);
            movesList.appendChild(row);
        } else {
            const rows = movesList.querySelectorAll('.move-row');
            const lastRow = rows[rows.length - 1];
            if (lastRow) {
                const bCell = document.createElement('span');
                bCell.className = 'move-cell active-move';
                bCell.textContent = san;
                lastRow.appendChild(bCell);
            }
        }

        // Deactivate all but last
        movesList.querySelectorAll('.move-cell').forEach(c => c.classList.remove('active-move'));
        const allCells = movesList.querySelectorAll('.move-cell');
        if (allCells.length > 0) allCells[allCells.length - 1].classList.add('active-move');

        movesList.scrollTop = movesList.scrollHeight;
    }

    _updateCaptured() {
        const captured = this.game.getCapturedPieces();
        const advantage = this.game.getMaterialAdvantage();
        const pieceOrder = ['q', 'r', 'b', 'n', 'p'];
        const unicodeMap = {
            w: { q: '♛', r: '♜', b: '♝', n: '♞', p: '♟' },
            b: { q: '♕', r: '♖', b: '♗', n: '♘', p: '♙' }
        };

        // Player captured (pieces player has taken = opponent's lost pieces)
        const playerCapturedEl = document.getElementById('player-captured');
        const opponentCapturedEl = document.getElementById('opponent-captured');

        const playerIsWhite = this.playerColor === Chess.WHITE;

        // Player's captures
        let playerHTML = '';
        for (const type of pieceOrder) {
            const count = playerIsWhite ? captured.w[type] : captured.b[type];
            const sym = playerIsWhite ? unicodeMap.w[type] : unicodeMap.b[type];
            for (let i = 0; i < count; i++) playerHTML += `<span>${sym}</span>`;
        }
        if ((playerIsWhite && advantage > 0) || (!playerIsWhite && advantage < 0)) {
            playerHTML += `<span class="advantage">+${Math.abs(advantage)}</span>`;
        }
        playerCapturedEl.innerHTML = playerHTML;

        // Opponent's captures
        let oppHTML = '';
        for (const type of pieceOrder) {
            const count = playerIsWhite ? captured.b[type] : captured.w[type];
            const sym = playerIsWhite ? unicodeMap.b[type] : unicodeMap.w[type];
            for (let i = 0; i < count; i++) oppHTML += `<span>${sym}</span>`;
        }
        if ((!playerIsWhite && advantage > 0) || (playerIsWhite && advantage < 0)) {
            oppHTML += `<span class="advantage">+${Math.abs(advantage)}</span>`;
        }
        opponentCapturedEl.innerHTML = oppHTML;
    }

    // Clocks
    _startClock(who) {
        this._stopClock();
        const playerClockEl = document.getElementById('player-clock');
        const oppClockEl = document.getElementById('opponent-clock');
        playerClockEl.classList.remove('active-clock', 'low-time');
        oppClockEl.classList.remove('active-clock', 'low-time');

        if (who === 'player') {
            playerClockEl.classList.add('active-clock');
            this.clockInterval = setInterval(() => {
                this.playerTime = Math.max(0, this.playerTime - 1);
                this._updateClocks();
                if (this.playerTime <= 0) {
                    this._endGame(this.playerColor === Chess.WHITE ? Chess.BLACK : Chess.WHITE, 'timeout');
                }
            }, 1000);
        } else {
            oppClockEl.classList.add('active-clock');
            this.clockInterval = setInterval(() => {
                this.opponentTime = Math.max(0, this.opponentTime - 1);
                this._updateClocks();
                if (this.opponentTime <= 0) {
                    this._endGame(this.playerColor, 'timeout');
                }
            }, 1000);
        }
    }

    _stopClock() {
        if (this.clockInterval) { clearInterval(this.clockInterval); this.clockInterval = null; }
    }

    _updateClocks() {
        const format = (s) => {
            const m = Math.floor(s / 60);
            const sec = s % 60;
            return `${m}:${sec.toString().padStart(2, '0')}`;
        };
        const pEl = document.getElementById('player-clock');
        const oEl = document.getElementById('opponent-clock');
        pEl.textContent = format(this.playerTime);
        oEl.textContent = format(this.opponentTime);
        if (this.playerTime <= 30) pEl.classList.add('low-time');
        if (this.opponentTime <= 30) oEl.classList.add('low-time');
    }

    // Promotion dialog
    _showPromotionDialog(from, to, callback) {
        const modal = document.getElementById('promotion-modal');
        const container = document.getElementById('promotion-pieces');
        container.innerHTML = '';
        const color = this.playerColor;
        for (const type of ['q', 'r', 'b', 'n']) {
            const btn = document.createElement('div');
            btn.className = 'promotion-piece';
            const img = document.createElement('img');
            img.src = PIECE_IMAGES[color + type];
            img.style.width = '100%'; img.style.height = '100%';
            img.draggable = false;
            btn.appendChild(img);
            btn.addEventListener('click', () => {
                modal.classList.add('hidden');
                callback(type);
            });
            container.appendChild(btn);
        }
        modal.classList.remove('hidden');
    }

    // Game end
    _endGame(winner, reason) {
        this.gameActive = false;
        this._stopClock();
        this.boardUI.interactive = false;
        this.sound.gameEnd();

        const modal = document.getElementById('gameover-modal');
        const icon = document.getElementById('gameover-icon');
        const title = document.getElementById('gameover-title');
        const reasonEl = document.getElementById('gameover-reason');

        if (winner === this.playerColor) {
            icon.textContent = '🎉';
            title.textContent = 'You Win!';
        } else if (winner) {
            icon.textContent = '😞';
            title.textContent = 'You Lose';
        } else {
            icon.textContent = '🤝';
            title.textContent = 'Draw';
        }

        const reasons = {
            checkmate: 'by Checkmate',
            stalemate: 'by Stalemate',
            'fifty-move': 'by 50-Move Rule',
            threefold: 'by Threefold Repetition',
            insufficient: 'by Insufficient Material',
            timeout: 'on Time',
            resignation: 'by Resignation'
        };
        reasonEl.textContent = reasons[reason] || reason;
        modal.classList.remove('hidden');
    }

    _takeback() {
        if (!this.gameActive || this.isThinking) return;
        // Undo two moves (bot + player)
        if (this.game.history.length >= 2) {
            this.game.undoMove();
            this.game.undoMove();
            this.boardUI.render(this.game);
            this.boardUI.interactive = true;
            // Update move list
            this._rebuildMoveList();
            this._updateCaptured();
            // Update last move highlight
            if (this.game.history.length > 0) {
                const last = this.game.history[this.game.history.length - 1];
                this.boardUI.setLastMove(last.move.from, last.move.to);
            } else {
                this.boardUI.lastMoveFrom = -1;
                this.boardUI.lastMoveTo = -1;
                this.boardUI._highlightSquares();
            }
        }
    }

    _rebuildMoveList() {
        const movesList = document.getElementById('moves-list');
        movesList.innerHTML = '';
        for (let i = 0; i < this.game.moveList.length; i++) {
            const san = this.game.moveList[i];
            if (i % 2 === 0) {
                const row = document.createElement('div');
                row.className = 'move-row';
                const numEl = document.createElement('span');
                numEl.className = 'move-number';
                numEl.textContent = Math.floor(i / 2 + 1) + '.';
                const cell = document.createElement('span');
                cell.className = 'move-cell';
                cell.textContent = san;
                row.appendChild(numEl);
                row.appendChild(cell);
                movesList.appendChild(row);
            } else {
                const rows = movesList.querySelectorAll('.move-row');
                const lastRow = rows[rows.length - 1];
                const cell = document.createElement('span');
                cell.className = 'move-cell';
                cell.textContent = san;
                lastRow.appendChild(cell);
            }
        }
        const allCells = movesList.querySelectorAll('.move-cell');
        if (allCells.length > 0) allCells[allCells.length - 1].classList.add('active-move');
    }

    _resign() {
        if (!this.gameActive) return;
        const winner = this.playerColor === Chess.WHITE ? Chess.BLACK : Chess.WHITE;
        this._endGame(winner, 'resignation');
    }

    // ===================== LEARN WITH OM =====================

    _setupLearnScreen() {
        document.getElementById('learn-back-btn').addEventListener('click', () => {
            document.getElementById('learn-screen').classList.remove('active');
            document.getElementById('start-screen').classList.add('active');
        });

        const colorBtns = document.querySelectorAll('.learn-color-btn');
        colorBtns.forEach(btn => {
            btn.addEventListener('click', () => {
                colorBtns.forEach(b => b.classList.remove('active'));
                btn.classList.add('active');
                this.learnColor = btn.dataset.color;
                this._populateOpenings();
            });
        });
    }

    _showLearnScreen() {
        document.getElementById('start-screen').classList.remove('active');
        document.getElementById('learn-screen').classList.add('active');
        this.learnColor = 'white';
        document.querySelectorAll('.learn-color-btn').forEach(b => b.classList.remove('active'));
        document.querySelector('.learn-color-btn[data-color="white"]').classList.add('active');
        this._populateOpenings();
    }

    _populateOpenings() {
        const list = document.getElementById('openings-list');
        const openings = OPENINGS_DB[this.learnColor] || [];
        list.innerHTML = openings.map((op, i) => `
            <div class="opening-card" data-index="${i}">
                <span class="opening-eco">${op.eco}</span>
                <div class="opening-info">
                    <div class="opening-name">${op.name}</div>
                    <div class="opening-desc">${op.description}</div>
                </div>
                <span class="opening-arrow">›</span>
            </div>
        `).join('');

        list.querySelectorAll('.opening-card').forEach(card => {
            card.addEventListener('click', () => {
                const idx = parseInt(card.dataset.index);
                this._startLearnMode(openings[idx]);
            });
        });
    }

    _startLearnMode(opening) {
        this.learnOpening = opening;
        this.learnMoveIndex = 0;
        this.learnMode = true;
        this.learnPhase = 'book';
        this.learnContMoves = [];
        this.learnContCount = 0;
        this.gameActive = false;

        // Determine player color
        this.playerColor = this.learnColor === 'white' ? Chess.WHITE : Chess.BLACK;

        // Reset board
        this.game.reset();
        this.boardUI.playerColor = this.playerColor;
        this.boardUI.setFlipped(this.playerColor === Chess.BLACK);
        this.boardUI.lastMoveFrom = -1;
        this.boardUI.lastMoveTo = -1;
        this.boardUI.selectedSq = -1;
        this.boardUI.legalSquares = [];
        this.boardUI.interactive = false;

        // Switch screens
        document.getElementById('learn-screen').classList.remove('active');
        document.getElementById('start-screen').classList.remove('active');
        document.getElementById('game-screen').classList.add('active');
        document.getElementById('gameover-modal').classList.add('hidden');

        // Set up player bars for learn mode
        document.getElementById('bot-name').textContent = 'Learn with Om';
        document.getElementById('bot-rating').textContent = '';
        document.getElementById('opponent-clock').style.display = 'none';
        document.getElementById('player-clock').style.display = 'none';

        // Build the learn panel
        this._buildLearnPanel();

        this.boardUI._buildBoard();
        this.boardUI._setupDrag();
        this.boardUI.render(this.game);

        // Set up move handler for learn mode
        this.boardUI.onMove = (from, to, promotion) => {
            this._learnPlayerMove(from, to, promotion);
        };

        // Start the lesson
        this._learnAdvance();
    }

    _buildLearnPanel() {
        const panel = document.querySelector('.side-panel');
        panel.innerHTML = `
            <div class="learn-panel-header">
                <div>
                    <span class="panel-eyebrow">Opening trainer</span>
                    <h3>Guided lesson</h3>
                </div>
                <button class="close-learn" id="close-learn" title="Close">Close</button>
            </div>
            <div class="learn-opening-name" id="learn-op-name">${this.learnOpening.name}</div>
            <div class="learn-strategy" id="learn-strategy">${this.learnOpening.strategy}</div>
            <div class="learn-move-info" id="learn-move-info">
                <div class="learn-move-number" id="learn-move-num">Ready to begin</div>
                <div class="learn-move-san" id="learn-move-san"></div>
                <div class="learn-move-explanation" id="learn-move-exp">Follow the arrows and play the moves to learn this opening.</div>
            </div>
            <div class="learn-prompt prompt-your-turn" id="learn-prompt">Let's begin!</div>
            <div class="learn-nav">
                <button class="learn-nav-btn" id="learn-restart">Restart line</button>
                <button class="learn-nav-btn btn-primary" id="learn-next-opening">Next opening</button>
            </div>
        `;
        document.getElementById('close-learn').addEventListener('click', () => this._exitLearnMode());
        document.getElementById('learn-restart').addEventListener('click', () => this._startLearnMode(this.learnOpening));
        document.getElementById('learn-next-opening').addEventListener('click', () => this._nextLearnOpening());
    }

    _learnAdvance() {
        const moves = this.learnOpening.moves;
        if (this.learnMoveIndex >= moves.length) {
            this._learnComplete();
            return;
        }

        const move = moves[this.learnMoveIndex];
        const isWhiteMove = this.learnMoveIndex % 2 === 0;
        const isPlayerMove = (isWhiteMove && this.playerColor === Chess.WHITE) ||
                             (!isWhiteMove && this.playerColor === Chess.BLACK);

        if (isPlayerMove) {
            // Player needs to make this move
            this.boardUI.interactive = true;
            const from = this.game._parseSq(move.uci.substring(0, 2));
            const to = this.game._parseSq(move.uci.substring(2, 4));
            this._drawArrow(from, to);

            const prompt = document.getElementById('learn-prompt');
            prompt.className = 'learn-prompt prompt-your-turn';
            prompt.textContent = `Your turn — play ${move.san}`;
        } else {
            // Auto-play opponent's move
            this.boardUI.interactive = false;
            this._clearArrow();
            setTimeout(() => {
                const from = this.game._parseSq(move.uci.substring(0, 2));
                const to = this.game._parseSq(move.uci.substring(2, 4));
                const promotion = move.uci.length > 4 ? move.uci[4] : undefined;
                const result = this.game.makeMove(from, to, promotion);
                if (result) {
                    this._playMoveSound(result);
                    this.boardUI.setLastMove(from, to);
                    this.boardUI.render(this.game);
                }
                this._showLearnMoveInfo(this.learnMoveIndex);
                this.learnMoveIndex++;
                // Advance to next (player's turn)
                setTimeout(() => this._learnAdvance(), 600);
            }, 500);
        }
    }

    _learnPlayerMove(from, to, promotion) {
        if (!this.learnMode || !this.learnOpening) return;

        // If in continuation phase, delegate
        if (this.learnPhase === 'continuation') {
            this._learnContPlayerMove(from, to, promotion);
            return;
        }

        const moves = this.learnOpening.moves;
        if (this.learnMoveIndex >= moves.length) return;

        const expected = moves[this.learnMoveIndex];
        const expectedFrom = this.game._parseSq(expected.uci.substring(0, 2));
        const expectedTo = this.game._parseSq(expected.uci.substring(2, 4));

        if (from === expectedFrom && to === expectedTo) {
            // Correct move!
            this._clearArrow();
            const result = this.game.makeMove(from, to, promotion || undefined);
            if (!result) return;
            this._playMoveSound(result);
            this.boardUI.setLastMove(from, to);
            this.boardUI.render(this.game);
            this._showLearnMoveInfo(this.learnMoveIndex);
            this.learnMoveIndex++;
            this.boardUI.interactive = false;
            // Advance to opponent's move or next player move
            setTimeout(() => this._learnAdvance(), 600);
        } else {
            // Wrong move
            this.sound.illegal();
            const prompt = document.getElementById('learn-prompt');
            prompt.className = 'learn-prompt prompt-wrong';
            prompt.textContent = `Not quite — try ${expected.san}. Look at the arrow!`;
        }
    }

    _showLearnMoveInfo(index) {
        const move = this.learnOpening.moves[index];
        const moveNum = Math.floor(index / 2) + 1;
        const isWhite = index % 2 === 0;
        const numLabel = `Move ${moveNum}${isWhite ? '. ' : '... '}(${isWhite ? 'White' : 'Black'})`;

        document.getElementById('learn-move-num').textContent = numLabel;
        document.getElementById('learn-move-san').textContent = move.san;
        document.getElementById('learn-move-exp').textContent = move.explanation;

        const prompt = document.getElementById('learn-prompt');
        prompt.className = 'learn-prompt prompt-waiting';
        prompt.textContent = isWhite ? "Black's response..." : "White's response...";
    }

    _learnComplete() {
        // Transition from book phase to continuation phase
        this.learnPhase = 'continuation';
        this._clearArrow();

        document.getElementById('learn-move-num').textContent = 'Opening Complete!';
        document.getElementById('learn-move-san').textContent = '✓';
        document.getElementById('learn-move-exp').textContent =
            `Great! Now let's improve the position. Stockfish will suggest 2 strong moves — the best move (blue) and a good alternative (green). Play either one!`;

        const prompt = document.getElementById('learn-prompt');
        prompt.className = 'learn-prompt prompt-waiting';
        prompt.textContent = 'Analyzing position...';

        // Initialize continuation engine
        if (!this.learnContEngine) {
            this.learnContEngine = new StockfishEngine();
            this.learnContEngine.skillLevel = 20;
            this.learnContEngine.depth = 14;
        }

        setTimeout(() => this._learnContAdvance(), 800);
    }

    _learnContAdvance() {
        if (!this.learnMode || this.learnPhase !== 'continuation') return;

        // Check if game is over
        const status = this.game.isGameOver();
        if (status.over) {
            this._learnFinished();
            return;
        }

        // Limit to ~10 continuation rounds
        if (this.learnContCount >= 10) {
            this._learnFinished();
            return;
        }

        const isPlayerTurn = this.game.turn === this.playerColor;

        if (isPlayerTurn) {
            // Get top 2 moves for the player
            const fen = this.game.fen();
            const prompt = document.getElementById('learn-prompt');
            prompt.className = 'learn-prompt prompt-waiting';
            prompt.textContent = 'Finding best moves...';

            const doSearch = () => {
                this.learnContEngine.getTopMoves(fen, 2, 14, (results) => {
                    if (!this.learnMode || this.learnPhase !== 'continuation') return;
                    if (results.length === 0) { this._learnFinished(); return; }

                    this.learnContMoves = results;
                    const arrows = [];
                    const moveLabels = [];

                    // Best move - blue arrow
                    const best = results[0];
                    const bestFrom = this.game._parseSq(best.move.substring(0, 2));
                    const bestTo = this.game._parseSq(best.move.substring(2, 4));
                    arrows.push({ from: bestFrom, to: bestTo, color: 'rgba(0, 130, 255, 0.85)' });
                    moveLabels.push(`<span class="cont-move-best">${this._uciToSan(best.move)} (best, ${best.score >= 0 ? '+' : ''}${best.score.toFixed(1)})</span>`);

                    // Second move - green arrow (if available)
                    if (results.length > 1) {
                        const alt = results[1];
                        const altFrom = this.game._parseSq(alt.move.substring(0, 2));
                        const altTo = this.game._parseSq(alt.move.substring(2, 4));
                        arrows.push({ from: altFrom, to: altTo, color: 'rgba(100, 200, 80, 0.75)', opacity: 0.7, width: undefined });
                        moveLabels.push(`<span class="cont-move-alt">${this._uciToSan(alt.move)} (good, ${alt.score >= 0 ? '+' : ''}${alt.score.toFixed(1)})</span>`);
                    }

                    this._drawArrows(arrows);

                    const moveNum = Math.floor(this.game.moveList.length / 2) + 1;
                    document.getElementById('learn-move-num').textContent = `Move ${moveNum} — Your Turn`;
                    document.getElementById('learn-move-san').innerHTML = moveLabels.join('<br>');
                    document.getElementById('learn-move-exp').textContent =
                        'Play the blue (best) or green (good) move. Both are strong continuations!';

                    prompt.className = 'learn-prompt prompt-your-turn';
                    prompt.textContent = 'Your turn — play one of the suggested moves';
                    this.boardUI.interactive = true;
                });
            };

            if (this.learnContEngine.ready) doSearch();
            else setTimeout(doSearch, 1000);
        } else {
            // Opponent's turn — auto-play best move
            this.boardUI.interactive = false;
            this._clearArrow();
            const prompt = document.getElementById('learn-prompt');
            prompt.className = 'learn-prompt prompt-waiting';
            prompt.textContent = "Opponent is thinking...";

            const fen = this.game.fen();
            const doSearch = () => {
                this.learnContEngine.getBestMove(fen, (bestMove) => {
                    if (!this.learnMode || this.learnPhase !== 'continuation') return;
                    if (!bestMove || bestMove === '(none)') { this._learnFinished(); return; }

                    const from = this.game._parseSq(bestMove.substring(0, 2));
                    const to = this.game._parseSq(bestMove.substring(2, 4));
                    const promotion = bestMove.length > 4 ? bestMove[4] : undefined;
                    const result = this.game.makeMove(from, to, promotion);
                    if (!result) { this._learnFinished(); return; }

                    this._playMoveSound(result);
                    this.boardUI.setLastMove(from, to);
                    this.boardUI.render(this.game);

                    const san = result.san;
                    document.getElementById('learn-move-num').textContent = 'Opponent played';
                    document.getElementById('learn-move-san').textContent = san;
                    document.getElementById('learn-move-exp').textContent = 'Now find a strong continuation...';

                    setTimeout(() => this._learnContAdvance(), 600);
                });
            };
            if (this.learnContEngine.ready) doSearch();
            else setTimeout(doSearch, 1000);
        }
    }

    _learnContPlayerMove(from, to, promotion) {
        if (!this.learnMode || this.learnPhase !== 'continuation') return;
        if (!this.learnContMoves || this.learnContMoves.length === 0) return;

        // Check if the move matches any of the suggested moves
        const uci = this._sqToUci(from) + this._sqToUci(to) + (promotion || '');
        const match = this.learnContMoves.find(m => m.move === uci);

        if (match) {
            this._clearArrow();
            const result = this.game.makeMove(from, to, promotion || undefined);
            if (!result) return;
            this._playMoveSound(result);
            this.boardUI.setLastMove(from, to);
            this.boardUI.render(this.game);
            this.boardUI.interactive = false;
            this.learnContCount++;

            const isBest = match === this.learnContMoves[0];
            document.getElementById('learn-move-num').textContent = isBest ? 'Excellent!' : 'Good choice!';
            document.getElementById('learn-move-san').textContent = result.san;
            document.getElementById('learn-move-exp').textContent = isBest
                ? 'That\'s the engine\'s top choice! Perfect play.'
                : 'A solid move. The engine\'s top pick was slightly better, but this is also strong.';

            const prompt = document.getElementById('learn-prompt');
            prompt.className = 'learn-prompt prompt-waiting';
            prompt.textContent = isBest ? '⭐ Best move!' : '✓ Good move!';

            setTimeout(() => this._learnContAdvance(), 800);
        } else {
            this.sound.illegal();
            const prompt = document.getElementById('learn-prompt');
            prompt.className = 'learn-prompt prompt-wrong';
            prompt.textContent = 'Try one of the suggested moves (follow the arrows)!';
        }
    }

    _sqToUci(sq) {
        const c = sq % 8;
        const r = Math.floor(sq / 8);
        return String.fromCharCode(97 + c) + (8 - r);
    }

    _uciToSan(uci) {
        // Try to get SAN from game by simulating
        const from = this.game._parseSq(uci.substring(0, 2));
        const to = this.game._parseSq(uci.substring(2, 4));
        const piece = this.game.pieceAt(from);
        if (!piece) return uci;
        const target = this.game.pieceAt(to);
        const prefix = piece.type === 'p' ? '' : piece.type.toUpperCase();
        const capture = target ? 'x' : '';
        const fromFile = piece.type === 'p' && capture ? uci[0] : '';
        return fromFile + prefix + capture + uci.substring(2, 4);
    }

    _learnFinished() {
        this._clearArrow();
        this.boardUI.interactive = false;
        const prompt = document.getElementById('learn-prompt');
        prompt.className = 'learn-prompt prompt-complete';
        prompt.textContent = `🎉 Lesson complete! You've mastered the ${this.learnOpening.name}!`;

        document.getElementById('learn-move-num').textContent = 'Lesson Complete!';
        document.getElementById('learn-move-san').textContent = '🌟';
        document.getElementById('learn-move-exp').textContent =
            `You learned the opening moves and practiced improving your position. Try this opening in a real game!`;
    }

    _nextLearnOpening() {
        const openings = OPENINGS_DB[this.learnColor] || [];
        const currentIdx = openings.indexOf(this.learnOpening);
        const nextIdx = (currentIdx + 1) % openings.length;
        this._startLearnMode(openings[nextIdx]);
    }

    _exitLearnMode() {
        this.learnMode = false;
        this.learnOpening = null;
        this.learnPhase = 'book';
        this.learnContMoves = [];
        if (this.learnContEngine) {
            this.learnContEngine.destroy();
            this.learnContEngine = null;
        }
        this._clearArrow();

        // Restore clocks
        document.getElementById('opponent-clock').style.display = '';
        document.getElementById('player-clock').style.display = '';

        // Restore side panel
        this._renderDefaultSidePanel();
        this._setupGameControls();

        // Restore move handler
        this.boardUI.onMove = (from, to, promotion) => {
            this._playerMove(from, to, promotion);
        };

        // Go to start
        document.getElementById('game-screen').classList.remove('active');
        document.getElementById('start-screen').classList.add('active');
    }

    _goToStart() {
        this.gameActive = false;
        this._stopClock();
        this.engine.stop();
        this._exitAnalysis();
        document.getElementById('game-screen').classList.remove('active');
        document.getElementById('gameover-modal').classList.add('hidden');
        document.getElementById('start-screen').classList.add('active');
    }

    // ===================== ANALYSIS =====================

    _startAnalysis() {
        document.getElementById('gameover-modal').classList.add('hidden');
        this.analysisMode = true;
        this.analysisData = []; // { fen, san, score, bestMove, classification }
        this.analysisFens = [];
        this.analysisIndex = -1; // -1 = starting position

        // Collect all FENs from game history
        const tempGame = new Chess();
        this.analysisFens.push(tempGame.fen());
        // Replay all moves to collect FENs
        const moves = [...this.game.moveList];
        const history = [...this.game.history];
        for (const state of history) {
            const m = state.move;
            tempGame.makeMove(m.from, m.to, m.promotion);
            this.analysisFens.push(tempGame.fen());
        }

        // Store SANs
        this.analysisSans = moves;
        this.analysisHistory = history;

        // Show eval bar
        document.getElementById('eval-bar-container').classList.remove('hidden');

        // Replace side panel with analysis UI
        this._showAnalysisPanel();
        this._runAnalysis();
    }
    _showAnalysisPanel() {
        const panel = document.querySelector('.side-panel');
        panel.innerHTML = `
            <div class="analysis-header">
                <div>
                    <span class="panel-eyebrow">Post-game review</span>
                    <h3>Analysis</h3>
                </div>
                <button class="close-analysis" id="close-analysis" title="Close">Close</button>
            </div>
            <div class="analysis-loading" id="analysis-loading">
                <div>Analyzing game...</div>
                <div style="margin-top:6px;font-size:12px;color:var(--text-secondary)" id="analysis-progress-text">0 / ${this.analysisFens.length} positions</div>
                <div class="progress-bar"><div class="progress-fill" id="analysis-progress"></div></div>
            </div>
            <div class="hidden" id="analysis-summary-container"></div>
            <div class="moves-panel analysis-moves-panel">
                <div class="move-history-header">Move history</div>
                <div class="moves-list analysis-moves-list" id="moves-list"></div>
            </div>
            <div class="analysis-nav">
                <button class="nav-btn" id="nav-start" title="Start">Start</button>
                <button class="nav-btn" id="nav-prev" title="Previous">Previous</button>
                <button class="nav-btn" id="nav-next" title="Next">Next</button>
                <button class="nav-btn" id="nav-end" title="End">End</button>
            </div>
        `;

        document.getElementById('close-analysis').addEventListener('click', () => this._exitAnalysis());
        document.getElementById('nav-start').addEventListener('click', () => this._goToPosition(-1));
        document.getElementById('nav-prev').addEventListener('click', () => this._goToPosition(this.analysisIndex - 1));
        document.getElementById('nav-next').addEventListener('click', () => this._goToPosition(this.analysisIndex + 1));
        document.getElementById('nav-end').addEventListener('click', () => this._goToPosition(this.analysisSans.length - 1));

        // Keyboard navigation
        this._analysisKeyHandler = (e) => {
            if (!this.analysisMode) return;
            if (e.key === 'ArrowLeft') this._goToPosition(this.analysisIndex - 1);
            if (e.key === 'ArrowRight') this._goToPosition(this.analysisIndex + 1);
            if (e.key === 'Home') this._goToPosition(-1);
            if (e.key === 'End') this._goToPosition(this.analysisSans.length - 1);
        };
        document.addEventListener('keydown', this._analysisKeyHandler);
    }

    _runAnalysis() {
        // Use a pool of parallel workers for speed
        this.analysisPool = new StockfishPool(4);

        // Build jobs — skip the last position (terminal)
        const jobs = [];
        const total = this.analysisFens.length;
        for (let i = 0; i < total - 1; i++) {
            jobs.push({ fen: this.analysisFens[i], index: i });
        }

        this.analysisPool.evaluateBatch(
            jobs,
            (done, count) => {
                const pct = Math.round((done / count) * 100);
                const progEl = document.getElementById('analysis-progress');
                const progText = document.getElementById('analysis-progress-text');
                if (progEl) progEl.style.width = pct + '%';
                if (progText) progText.textContent = `${done} / ${count} positions`;
            },
            (results) => {
                // Add the final terminal position score
                const lastScore = results.length > 0 ? results.at(-1).score : 0;
                results.push({ score: lastScore, bestMove: null, fen: this.analysisFens.at(-1) });
                this._onAnalysisComplete(results);
            }
        );
    }

    _onAnalysisComplete(scores) {
        // Classify each move — only classify player's moves, skip bot moves
        this.analysisData = [];
        const classifyCounts = { best: 0, excellent: 0, good: 0, inaccuracy: 0, mistake: 0, blunder: 0 };
        const playerIsWhite = this.playerColor === Chess.WHITE;

        for (let i = 0; i < this.analysisSans.length; i++) {
            if (!scores[i] || !scores[i + 1]) continue;
            const scoreBefore = scores[i].score;
            const scoreAfter = scores[i + 1].score;
            const isWhiteMove = i % 2 === 0;
            const isPlayerMove = (isWhiteMove && playerIsWhite) || (!isWhiteMove && !playerIsWhite);

            // Loss from the moving side's perspective (all scores are from white's POV)
            // Cap loss to avoid extreme outliers from mate scores
            const rawLoss = isWhiteMove
                ? scoreBefore - scoreAfter
                : scoreAfter - scoreBefore;
            const loss = Math.min(Math.max(0, rawLoss), 10);

            let classification = null;
            if (isPlayerMove) {
                if (loss <= 0.1) { classification = 'best'; classifyCounts.best++; }
                else if (loss <= 0.25) { classification = 'excellent'; classifyCounts.excellent++; }
                else if (loss <= 0.5) { classification = 'good'; classifyCounts.good++; }
                else if (loss <= 1.0) { classification = 'inaccuracy'; classifyCounts.inaccuracy++; }
                else if (loss <= 2.5) { classification = 'mistake'; classifyCounts.mistake++; }
                else { classification = 'blunder'; classifyCounts.blunder++; }
            }

            this.analysisData.push({
                san: this.analysisSans[i],
                scoreBefore,
                scoreAfter,
                loss,
                classification,
                isPlayerMove,
                isWhiteMove,
                bestMove: scores[i].bestMove,
                fen: this.analysisFens[i]
            });
        }

        // Calculate accuracy using win probability method (Lichess-style)
        // Win% = 50 + 50 * (2 / (1 + exp(-0.00368208 * cp)) - 1)
        const winProb = (cp) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);
        
        const playerMoves = this.analysisData.filter(d => d.isPlayerMove);
        const totalMoves = playerMoves.length;
        
        let accuracySum = 0;
        for (const d of playerMoves) {
            const isWhiteMove = d.isWhiteMove;
            const cpBefore = d.scoreBefore * 100;
            const cpAfter = d.scoreAfter * 100;
            // Win probability from the moving side's perspective
            const wpBefore = isWhiteMove ? winProb(cpBefore) : winProb(-cpBefore);
            const wpAfter = isWhiteMove ? winProb(cpAfter) : winProb(-cpAfter);
            // Move accuracy: how much win% was preserved
            const moveAccuracy = wpBefore > 1 ? Math.min(wpAfter / wpBefore, 1) * 100 : 100;
            accuracySum += Math.max(0, Math.min(100, moveAccuracy));
        }
        const accuracy = totalMoves > 0 ? accuracySum / totalMoves : 100;

        // Hide loading, show summary
        const loadingEl = document.getElementById('analysis-loading');
        if (loadingEl) loadingEl.classList.add('hidden');

        // Render accuracy + cards
        const summaryContainer = document.getElementById('analysis-summary-container');
        if (summaryContainer) {
            summaryContainer.classList.remove('hidden');
            summaryContainer.innerHTML = `
                <div class="accuracy-section">
                    <div class="accuracy-label">Game Accuracy</div>
                    <div class="accuracy-row">
                        <div class="accuracy-value">${accuracy.toFixed(1)}%</div>
                        <div>
                            <div class="accuracy-engine">Depth 12</div>
                            <div class="accuracy-engine-name">Stockfish 10</div>
                        </div>
                    </div>
                </div>
                <div class="summary-cards">
                    <div class="summary-card">
                        <div class="summary-card-bar bar-great"></div>
                        <div class="summary-card-info">
                            <span class="summary-card-count">${classifyCounts.best + classifyCounts.excellent + classifyCounts.good}</span>
                            <span class="summary-card-label">Great Moves</span>
                        </div>
                    </div>
                    <div class="summary-card">
                        <div class="summary-card-bar bar-best"></div>
                        <div class="summary-card-info">
                            <span class="summary-card-count">${classifyCounts.inaccuracy}</span>
                            <span class="summary-card-label">Inaccuracies</span>
                        </div>
                    </div>
                    <div class="summary-card">
                        <div class="summary-card-bar bar-mistake"></div>
                        <div class="summary-card-info">
                            <span class="summary-card-count">${classifyCounts.mistake}</span>
                            <span class="summary-card-label">Mistakes</span>
                        </div>
                    </div>
                    <div class="summary-card">
                        <div class="summary-card-bar bar-blunder"></div>
                        <div class="summary-card-info">
                            <span class="summary-card-count">${classifyCounts.blunder}</span>
                            <span class="summary-card-label">Blunders</span>
                        </div>
                    </div>
                </div>
            `;
        }

        // Rebuild move list with classifications
        this._rebuildAnalysisMoveList();
        this._goToPosition(this.analysisSans.length - 1);
    }

    _rebuildAnalysisMoveList() {
        const movesList = document.getElementById('moves-list');
        if (!movesList) return;
        movesList.innerHTML = '';

        const dotClass = {
            best: 'dot-best', excellent: 'dot-excellent', good: 'dot-good',
            inaccuracy: 'dot-inaccuracy', mistake: 'dot-mistake', blunder: 'dot-blunder'
        };

        for (let i = 0; i < this.analysisData.length; i++) {
            const d = this.analysisData[i];
            const isWhite = i % 2 === 0;
            const cssClass = d.classification ? `move-${d.classification}` : '';
            const dot = d.classification ? `<span class="move-dot ${dotClass[d.classification]}"></span>` : '';

            if (isWhite) {
                const row = document.createElement('div');
                row.className = 'move-row';
                const numEl = document.createElement('span');
                numEl.className = 'move-number';
                numEl.textContent = Math.floor(i / 2 + 1) + '.';
                row.appendChild(numEl);

                const cell = document.createElement('span');
                cell.className = `move-cell ${cssClass}`;
                cell.dataset.idx = i;
                cell.innerHTML = d.san + dot;
                cell.addEventListener('click', () => this._goToPosition(i));
                row.appendChild(cell);
                movesList.appendChild(row);
            } else {
                const rows = movesList.querySelectorAll('.move-row');
                const lastRow = rows[rows.length - 1];
                const cell = document.createElement('span');
                cell.className = `move-cell ${cssClass}`;
                cell.dataset.idx = i;
                cell.innerHTML = d.san + dot;
                cell.addEventListener('click', () => this._goToPosition(i));
                lastRow.appendChild(cell);
            }
        }
    }

    _goToPosition(idx) {
        if (!this.analysisMode) return;
        idx = Math.max(-1, Math.min(idx, this.analysisSans.length - 1));
        this.analysisIndex = idx;

        // Replay game to this position
        const tempGame = new Chess();
        for (let i = 0; i <= idx; i++) {
            const m = this.analysisHistory[i].move;
            tempGame.makeMove(m.from, m.to, m.promotion);
        }

        // Render board at this position
        this.boardUI.render(tempGame);
        if (idx >= 0) {
            const m = this.analysisHistory[idx].move;
            this.boardUI.setLastMove(m.from, m.to);
        } else {
            this.boardUI.lastMoveFrom = -1;
            this.boardUI.lastMoveTo = -1;
            this.boardUI._highlightSquares();
        }

        // Update eval bar
        if (idx >= 0 && this.analysisData[idx]) {
            this._updateEvalBar(this.analysisData[idx].scoreAfter);
        } else {
            this._updateEvalBar(0);
        }

        // Highlight active move in list
        const cells = document.querySelectorAll('#moves-list .move-cell');
        cells.forEach(c => c.classList.remove('active-move'));
        if (idx >= 0) {
            const active = document.querySelector(`#moves-list .move-cell[data-idx="${idx}"]`);
            if (active) {
                active.classList.add('active-move');
                active.scrollIntoView({ block: 'nearest' });
            }
        }

        // Update nav buttons
        const prevBtn = document.getElementById('nav-prev');
        const nextBtn = document.getElementById('nav-next');
        const startBtn = document.getElementById('nav-start');
        const endBtn = document.getElementById('nav-end');
        if (prevBtn) prevBtn.disabled = idx <= -1;
        if (startBtn) startBtn.disabled = idx <= -1;
        if (nextBtn) nextBtn.disabled = idx >= this.analysisSans.length - 1;
        if (endBtn) endBtn.disabled = idx >= this.analysisSans.length - 1;
    }

    _updateEvalBar(score) {
        const fill = document.getElementById('eval-bar-fill');
        const label = document.getElementById('eval-bar-label');
        if (!fill || !label) return;

        // Clamp score for display
        const clamped = Math.max(-10, Math.min(10, score));
        // Convert to percentage (50% = even, 100% = white winning huge)
        const pct = 50 + (clamped / 10) * 50;

        // If board is flipped, invert
        const finalPct = this.boardUI.flipped ? 100 - pct : pct;
        fill.style.height = finalPct + '%';

        if (Math.abs(score) >= 100) {
            label.textContent = score > 0 ? 'M' : '-M';
        } else {
            label.textContent = (score >= 0 ? '+' : '') + score.toFixed(1);
        }

        // Position label at bottom if white winning, top if black winning
        label.style.bottom = finalPct > 50 ? '4px' : 'auto';
        label.style.top = finalPct > 50 ? 'auto' : '4px';
        label.style.color = finalPct > 50 ? '#666' : '#ccc';
    }

    _exitAnalysis() {
        if (!this.analysisMode) return;
        this.analysisMode = false;
        if (this._analysisKeyHandler) {
            document.removeEventListener('keydown', this._analysisKeyHandler);
        }
        if (this.analysisPool) {
            this.analysisPool.destroy();
            this.analysisPool = null;
        }
        if (this.analysisEngine) {
            this.analysisEngine.destroy();
            this.analysisEngine = null;
        }
        document.getElementById('eval-bar-container').classList.add('hidden');

        // Restore side panel
        this._renderDefaultSidePanel();
        this._setupGameControls();
        this._rebuildMoveList();
        this.boardUI.render(this.game);
        if (this.game.history.length > 0) {
            const last = this.game.history[this.game.history.length - 1];
            this.boardUI.setLastMove(last.move.from, last.move.to);
        }
    }
}

// Initialize
document.addEventListener('DOMContentLoaded', () => {
    new ChessApp();
});