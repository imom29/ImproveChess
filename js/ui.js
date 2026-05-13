/**
 * UI Controller - renders board, handles interaction, sounds
 */
const PIECE_UNICODE = {
    wk: '♔', wq: '♕', wr: '♖', wb: '♗', wn: '♘', wp: '♙',
    bk: '♚', bq: '♛', br: '♜', bb: '♝', bn: '♞', bp: '♟'
};

// Chess.com neo piece images
const PIECE_IMAGES = {};
for (const color of ['w', 'b']) {
    for (const code of ['k', 'q', 'r', 'b', 'n', 'p']) {
        PIECE_IMAGES[color + code] = `https://images.chesscomfiles.com/chess-themes/pieces/neo/150/${color}${code}.png`;
    }
}

class BoardUI {
    constructor(boardEl) {
        this.boardEl = boardEl;
        this.flipped = false;
        this.squares = [];
        this.selectedSq = -1;
        this.legalSquares = [];
        this.onMove = null; // callback(from, to)
        this.onPromotionNeeded = null; // callback(from, to, callback)
        this.lastMoveFrom = -1;
        this.lastMoveTo = -1;
        this.dragPiece = null;
        this.dragFromSq = -1;
        this.interactive = true;
        this.playerColor = Chess.WHITE;
        this._buildBoard();
        this._setupDrag();
    }

    _buildBoard() {
        this.boardEl.innerHTML = '';
        this.squares = [];
        for (let i = 0; i < 64; i++) {
            const sq = document.createElement('div');
            const idx = this.flipped ? 63 - i : i;
            const r = Math.floor(idx / 8), c = idx % 8;
            sq.className = 'square ' + ((r + c) % 2 === 0 ? 'light' : 'dark');
            sq.dataset.sq = idx;

            // Coordinate labels (chess.com style - on edge squares)
            if ((this.flipped ? i : i) % 8 === 0) {
                // Rank label on left column
                const label = document.createElement('span');
                label.className = 'coord-label coord-rank ' + ((r + c) % 2 === 0 ? 'coord-on-light' : 'coord-on-dark');
                label.textContent = 8 - r;
                sq.appendChild(label);
            }
            if ((this.flipped ? 63 - i : i) >= 56) {
                // File label on bottom row
                const label = document.createElement('span');
                label.className = 'coord-label coord-file ' + ((r + c) % 2 === 0 ? 'coord-on-light' : 'coord-on-dark');
                label.textContent = String.fromCharCode(97 + c);
                sq.appendChild(label);
            }

            sq.addEventListener('click', () => this._onSquareClick(idx));
            this.squares.push({ el: sq, idx });
            this.boardEl.appendChild(sq);
        }
    }

    _setupDrag() {
        // Remove old listeners
        if (this._dragCleanup) this._dragCleanup();
        let ghostEl = null;

        const onDragStart = (e) => {
            if (!this.interactive) return;
            const touch = e.touches ? e.touches[0] : e;
            const sqEl = touch.target.closest('.square');
            if (!sqEl) return;
            const sq = parseInt(sqEl.dataset.sq);
            const pieceEl = sqEl.querySelector('.piece');
            if (!pieceEl) return;

            // Check if it's the player's piece
            const game = window.chessApp?.game;
            if (!game) return;
            const piece = game.pieceAt(sq);
            if (!piece || piece.color !== this.playerColor || piece.color !== game.turn) return;

            e.preventDefault();
            this.dragFromSq = sq;
            this._onSquareClick(sq); // Select and show legal moves

            // Create drag image
            this.dragPiece = pieceEl.cloneNode(true);
            this.dragPiece.classList.add('dragging');
            document.body.appendChild(this.dragPiece);
            this._moveDragPiece(touch.clientX, touch.clientY);

            // Ghost on original square
            pieceEl.classList.add('ghost-piece');
            ghostEl = pieceEl;
        };

        const onDragMove = (e) => {
            if (!this.dragPiece) return;
            e.preventDefault();
            const touch = e.touches ? e.touches[0] : e;
            this._moveDragPiece(touch.clientX, touch.clientY);
        };

        const onDragEnd = (e) => {
            if (!this.dragPiece) return;
            e.preventDefault();
            const touch = e.changedTouches ? e.changedTouches[0] : e;

            // Find target square
            this.dragPiece.remove();
            this.dragPiece = null;
            if (ghostEl) { ghostEl.classList.remove('ghost-piece'); ghostEl = null; }

            const targetEl = document.elementFromPoint(touch.clientX, touch.clientY);
            const sqEl = targetEl?.closest('.square');
            if (sqEl) {
                const toSq = parseInt(sqEl.dataset.sq);
                if (toSq !== this.dragFromSq && this.legalSquares.includes(toSq)) {
                    this._tryMove(this.dragFromSq, toSq);
                }
            }
            this.dragFromSq = -1;
        };

        this.boardEl.addEventListener('mousedown', onDragStart);
        document.addEventListener('mousemove', onDragMove);
        document.addEventListener('mouseup', onDragEnd);
        this.boardEl.addEventListener('touchstart', onDragStart, { passive: false });
        document.addEventListener('touchmove', onDragMove, { passive: false });
        document.addEventListener('touchend', onDragEnd, { passive: false });

        this._dragCleanup = () => {
            this.boardEl.removeEventListener('mousedown', onDragStart);
            document.removeEventListener('mousemove', onDragMove);
            document.removeEventListener('mouseup', onDragEnd);
            this.boardEl.removeEventListener('touchstart', onDragStart);
            document.removeEventListener('touchmove', onDragMove);
            document.removeEventListener('touchend', onDragEnd);
        };
    }

    _moveDragPiece(x, y) {
        if (!this.dragPiece) return;
        this.dragPiece.style.left = (x - 36) + 'px';
        this.dragPiece.style.top = (y - 36) + 'px';
    }

    _onSquareClick(sq) {
        if (!this.interactive) return;
        const game = window.chessApp?.game;
        if (!game) return;

        // If a piece is selected and clicking a legal square => move
        if (this.selectedSq >= 0 && this.legalSquares.includes(sq)) {
            this._tryMove(this.selectedSq, sq);
            return;
        }

        // Select piece
        const piece = game.pieceAt(sq);
        if (piece && piece.color === this.playerColor && piece.color === game.turn) {
            this.selectedSq = sq;
            const moves = game.legalMovesFrom(sq);
            this.legalSquares = moves.map(m => m.to);
            this._highlightSquares();
        } else {
            this._clearSelection();
        }
    }

    _tryMove(from, to) {
        const game = window.chessApp?.game;
        if (!game) return;
        const piece = game.pieceAt(from);
        // Check for promotion
        if (piece?.type === 'p') {
            const toRank = Math.floor(to / 8);
            if ((piece.color === Chess.WHITE && toRank === 0) || (piece.color === Chess.BLACK && toRank === 7)) {
                this._clearSelection();
                if (this.onPromotionNeeded) {
                    this.onPromotionNeeded(from, to, (promo) => {
                        if (this.onMove) this.onMove(from, to, promo);
                    });
                }
                return;
            }
        }
        this._clearSelection();
        if (this.onMove) this.onMove(from, to);
    }

    _highlightSquares() {
        const game = window.chessApp?.game;
        // Clear old
        for (const { el, idx } of this.squares) {
            const r = Math.floor(idx / 8), c = idx % 8;
            el.className = 'square ' + ((r + c) % 2 === 0 ? 'light' : 'dark');
            // Re-apply last move
            if (idx === this.lastMoveFrom || idx === this.lastMoveTo) {
                el.classList.add((r + c) % 2 === 0 ? 'last-move-light' : 'last-move-dark');
            }
        }
        // Selected
        if (this.selectedSq >= 0) {
            const sqData = this.squares.find(s => s.idx === this.selectedSq);
            if (sqData) sqData.el.classList.add('selected');
        }
        // Legal moves
        for (const sq of this.legalSquares) {
            const sqData = this.squares.find(s => s.idx === sq);
            if (sqData) {
                if (game && game.pieceAt(sq)) {
                    sqData.el.classList.add('legal-capture');
                } else if (sq === game?.enPassant && game.pieceAt(this.selectedSq)?.type === 'p') {
                    sqData.el.classList.add('legal-capture');
                } else {
                    sqData.el.classList.add('legal-move');
                }
            }
        }
        // Check highlight (skip in analysis mode)
        if (!window.chessApp?.analysisMode && game && game.isInCheck(game.turn)) {
            const kingSq = game._findKing(game.turn);
            const sqData = this.squares.find(s => s.idx === kingSq);
            if (sqData) sqData.el.classList.add('check');
        }
    }

    _clearSelection() {
        this.selectedSq = -1;
        this.legalSquares = [];
        this._highlightSquares();
    }

    render(game) {
        for (const { el, idx } of this.squares) {
            // Remove old pieces (keep coord labels)
            const oldPiece = el.querySelector('.piece');
            if (oldPiece) oldPiece.remove();

            const piece = game.pieceAt(idx);
            if (piece) {
                const img = document.createElement('img');
                img.className = 'piece';
                img.src = PIECE_IMAGES[piece.color + piece.type];
                img.draggable = false;
                el.appendChild(img);
            }
        }
        this._highlightSquares();
    }

    setLastMove(from, to) {
        this.lastMoveFrom = from;
        this.lastMoveTo = to;
        this._highlightSquares();
    }

    flip() {
        this.flipped = !this.flipped;
        this._buildBoard();
        this._setupDrag();
    }

    setFlipped(flipped) {
        if (this.flipped !== flipped) {
            this.flipped = flipped;
            this._buildBoard();
        }
    }
}

// Sound effects using Web Audio API
class SoundManager {
    constructor() {
        this.ctx = null;
        this._init();
    }

    _init() {
        try { this.ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch(e) {}
    }

    _resume() {
        if (this.ctx?.state === 'suspended') this.ctx.resume();
    }

    _beep(freq, duration, type = 'sine', vol = 0.15) {
        this._resume();
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
        osc.connect(gain).connect(this.ctx.destination);
        osc.start(); osc.stop(this.ctx.currentTime + duration);
    }

    move()    { this._beep(600, 0.08, 'sine', 0.12); }
    capture() { this._beep(300, 0.12, 'square', 0.15); }
    check()   { this._beep(800, 0.15, 'sawtooth', 0.1); }
    castle()  { this._beep(500, 0.06, 'sine', 0.1); setTimeout(() => this._beep(600, 0.06, 'sine', 0.1), 80); }
    gameEnd() { this._beep(400, 0.3, 'triangle', 0.12); setTimeout(() => this._beep(300, 0.3, 'triangle', 0.12), 200); }
    illegal() { this._beep(200, 0.15, 'square', 0.08); }
    promote() { this._beep(700, 0.1, 'sine', 0.12); setTimeout(() => this._beep(900, 0.12, 'sine', 0.12), 100); }
}
