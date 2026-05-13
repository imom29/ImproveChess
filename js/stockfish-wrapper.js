/**
 * Stockfish Web Worker Wrapper
 * Uses stockfish.js WASM from CDN
 */
class StockfishEngine {
    constructor() {
        this.worker = null;
        this.ready = false;
        this.onBestMove = null;
        this.skillLevel = 10;
        this.depth = 10;
        this.moveTime = 600;
        this._initWorker();
    }

    _initWorker() {
        // Use stockfish.js from CDN via a blob worker
        const workerCode = `importScripts('https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/10.0.2/stockfish.js');`;
        const blob = new Blob([workerCode], { type: 'application/javascript' });
        this.worker = new Worker(URL.createObjectURL(blob));

        this.worker.onmessage = (e) => {
            const line = e.data;
            if (line === 'uciok') {
                this.ready = true;
                this.worker.postMessage('isready');
            }
            if (line === 'readyok') {
                this._applySettings();
            }
            if (typeof line === 'string' && line.startsWith('bestmove')) {
                const parts = line.split(' ');
                const bestMove = parts[1];
                if (this.onBestMove) {
                    this.onBestMove(bestMove);
                }
            }
        };

        this.worker.postMessage('uci');
    }

    _applySettings() {
        this.worker.postMessage(`setoption name Skill Level value ${this.skillLevel}`);
    }

    setDifficulty(level) {
        // level: 1-20 (maps to stockfish skill 0-20 and depth)
        if (level <= 1) { this.skillLevel = 0; this.depth = 1; this.moveTime = 100; }
        else if (level <= 3) { this.skillLevel = 3; this.depth = 4; this.moveTime = 200; }
        else if (level <= 5) { this.skillLevel = 6; this.depth = 6; this.moveTime = 400; }
        else if (level <= 8) { this.skillLevel = 10; this.depth = 8; this.moveTime = 600; }
        else if (level <= 12) { this.skillLevel = 15; this.depth = 10; this.moveTime = 800; }
        else { this.skillLevel = 20; this.depth = 12; this.moveTime = 1000; }
        this._applySettings();
    }

    getBestMove(fen, callback) {
        this.onBestMove = callback;
        this.worker.postMessage(`position fen ${fen}`);
        this.worker.postMessage(`go depth ${this.depth} movetime ${this.moveTime}`);
    }

    // Evaluate a position - returns { score, bestMove } via callback
    evaluate(fen, depth, callback) {
        // Check if this is a terminal position (no moves possible)
        // Stockfish will return "bestmove (none)" for these
        const oldHandler = this.worker.onmessage;
        let lastScore = 0;

        this.worker.onmessage = (e) => {
            const line = e.data;
            if (typeof line !== 'string') return;
            if (line.includes('score cp')) {
                const match = /score cp (-?\d+)/.exec(line);
                if (match) lastScore = Number.parseInt(match[1]) / 100;
            }
            if (line.includes('score mate')) {
                const match = /score mate (-?\d+)/.exec(line);
                if (match) {
                    const m = Number.parseInt(match[1]);
                    lastScore = m > 0 ? 100 : -100;
                }
            }
            if (line.startsWith('bestmove')) {
                const bm = line.split(' ')[1];
                this.worker.onmessage = oldHandler;
                callback({ score: lastScore, bestMove: bm });
            }
        };
        this.worker.postMessage('isready');
        this.worker.postMessage(`position fen ${fen}`);
        this.worker.postMessage(`go depth ${depth || 14}`);
    }

    // Get top N moves using MultiPV
    getTopMoves(fen, n, depth, callback) {
        const oldHandler = this.worker.onmessage;
        const pvMoves = {}; // keyed by pv number

        this.worker.onmessage = (e) => {
            const line = e.data;
            if (typeof line !== 'string') return;

            // Parse "info depth D multipv P score cp S ... pv MOVE ..."
            if (line.includes('multipv') && line.includes(' pv ')) {
                const pvMatch = /multipv (\d+)/.exec(line);
                const depthMatch = /depth (\d+)/.exec(line);
                if (!pvMatch || !depthMatch) return;
                const pvNum = parseInt(pvMatch[1]);
                const d = parseInt(depthMatch[1]);
                let score = 0;
                if (line.includes('score cp')) {
                    const m = /score cp (-?\d+)/.exec(line);
                    if (m) score = parseInt(m[1]) / 100;
                } else if (line.includes('score mate')) {
                    const m = /score mate (-?\d+)/.exec(line);
                    if (m) score = parseInt(m[1]) > 0 ? 100 : -100;
                }
                const pvPart = line.substring(line.indexOf(' pv ') + 4);
                const move = pvPart.split(' ')[0];
                pvMoves[pvNum] = { move, score, depth: d };
            }

            if (line.startsWith('bestmove')) {
                this.worker.onmessage = oldHandler;
                // Reset MultiPV
                this.worker.postMessage('setoption name MultiPV value 1');
                const results = [];
                for (let i = 1; i <= n; i++) {
                    if (pvMoves[i]) results.push(pvMoves[i]);
                }
                callback(results);
            }
        };
        this.worker.postMessage(`setoption name MultiPV value ${n}`);
        this.worker.postMessage('isready');
        this.worker.postMessage(`position fen ${fen}`);
        this.worker.postMessage(`go depth ${depth || 12}`);
    }

    stop() {
        this.worker.postMessage('stop');
    }

    destroy() {
        if (this.worker) {
            this.worker.terminate();
            this.worker = null;
        }
    }
}

/**
 * Pool of Stockfish workers for parallel analysis
 */
class StockfishPool {
    constructor(size = 4) {
        this.workers = [];
        this.size = size;
        this.readyWorkers = [];
        this._initPromises = [];
        for (let i = 0; i < size; i++) {
            this._initPromises.push(this._createWorker());
        }
    }

    _createWorker() {
        return new Promise((resolve) => {
            const workerCode = `importScripts('https://cdnjs.cloudflare.com/ajax/libs/stockfish.js/10.0.2/stockfish.js');`;
            const blob = new Blob([workerCode], { type: 'application/javascript' });
            const w = new Worker(URL.createObjectURL(blob));
            let phase = 'uci';
            w.onmessage = (e) => {
                if (e.data === 'uciok') {
                    w.postMessage('setoption name Skill Level value 20');
                    w.postMessage('isready');
                    phase = 'ready';
                }
                if (e.data === 'readyok' && phase === 'ready') {
                    this.workers.push(w);
                    this.readyWorkers.push(w);
                    resolve(w);
                }
            };
            w.postMessage('uci');
        });
    }

    evaluateBatch(jobs, onProgress, onComplete) {
        const results = new Array(jobs.length);
        let completed = 0;
        let nextJob = 0;
        const depth = 12;

        const dispatch = (worker) => {
            if (nextJob >= jobs.length) return;
            const job = jobs[nextJob++];
            let lastScore = 0;

            worker.onmessage = (e) => {
                const line = e.data;
                if (typeof line !== 'string') return;
                if (line.includes('score cp')) {
                    const m = /score cp (-?\d+)/.exec(line);
                    if (m) lastScore = Number.parseInt(m[1]) / 100;
                }
                if (line.includes('score mate')) {
                    const m = /score mate (-?\d+)/.exec(line);
                    if (m) lastScore = Number.parseInt(m[1]) > 0 ? 100 : -100;
                }
                if (line.startsWith('bestmove')) {
                    const bm = line.split(' ')[1];
                    const isBlack = job.fen.split(' ')[1] === 'b';
                    results[job.index] = {
                        score: isBlack ? -lastScore : lastScore,
                        bestMove: bm,
                        fen: job.fen
                    };
                    completed++;
                    if (onProgress) onProgress(completed, jobs.length);
                    if (completed >= jobs.length) {
                        onComplete(results);
                    } else {
                        dispatch(worker);
                    }
                }
            };
            worker.postMessage(`position fen ${job.fen}`);
            worker.postMessage(`go depth ${depth}`);
        };

        // Wait for ALL workers to be fully ready before dispatching any jobs
        Promise.all(this._initPromises).then(() => {
            for (const w of this.readyWorkers) {
                dispatch(w);
            }
        });
    }

    destroy() {
        for (const w of this.workers) w.terminate();
        this.workers = [];
    }
}
