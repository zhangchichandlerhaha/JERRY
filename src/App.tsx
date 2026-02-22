/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useCallback, useRef } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Trophy, 
  RotateCcw, 
  Play, 
  Pause, 
  Timer, 
  Zap, 
  ChevronLeft,
  Settings2,
  Info
} from 'lucide-react';
import confetti from 'canvas-confetti';
import { cn } from './lib/utils';

// --- Constants ---
const COLS = 6;
const ROWS = 10;
const INITIAL_ROWS = 4;
const TARGET_MIN = 10;
const TARGET_MAX = 30;
const CELL_MIN = 1;
const CELL_MAX = 9;
const TIME_MODE_LIMIT = 10; // seconds per round

type GameMode = 'classic' | 'time';
type GameStatus = 'menu' | 'playing' | 'gameover';

interface Cell {
  id: string;
  value: number;
}

export default function App() {
  const [status, setStatus] = useState<GameStatus>('menu');
  const [mode, setMode] = useState<GameMode>('classic');
  const [grid, setGrid] = useState<(Cell | null)[][]>([]);
  const [target, setTarget] = useState(0);
  const [selected, setSelected] = useState<{ r: number; c: number }[]>([]);
  const [score, setScore] = useState(0);
  const [timeLeft, setTimeLeft] = useState(TIME_MODE_LIMIT);
  const [highScore, setHighScore] = useState(() => {
    const saved = localStorage.getItem('sum-burst-highscore');
    return saved ? parseInt(saved, 10) : 0;
  });

  const timerRef = useRef<NodeJS.Timeout | null>(null);

  // --- Initialization ---

  const generateTarget = useCallback(() => {
    return Math.floor(Math.random() * (TARGET_MAX - TARGET_MIN + 1)) + TARGET_MIN;
  }, []);

  const createCell = (): Cell => ({
    id: Math.random().toString(36).substr(2, 9),
    value: Math.floor(Math.random() * (CELL_MAX - CELL_MIN + 1)) + CELL_MIN,
  });

  const initGame = (selectedMode: GameMode) => {
    const newGrid: (Cell | null)[][] = Array.from({ length: ROWS }, () => 
      Array.from({ length: COLS }, () => null)
    );

    // Fill initial rows from the bottom
    for (let r = ROWS - 1; r >= ROWS - INITIAL_ROWS; r--) {
      for (let c = 0; c < COLS; c++) {
        newGrid[r][c] = createCell();
      }
    }

    setGrid(newGrid);
    setTarget(generateTarget());
    setScore(0);
    setMode(selectedMode);
    setStatus('playing');
    setSelected([]);
    setTimeLeft(TIME_MODE_LIMIT);
  };

  // --- Game Logic ---

  const addRow = useCallback(() => {
    setGrid(prev => {
      // Check if top row has any blocks
      if (prev[0].some(cell => cell !== null)) {
        setStatus('gameover');
        return prev;
      }

      const nextGrid = prev.map((row) => [...row]);

      // Shift everything up
      for (let r = 0; r < ROWS - 1; r++) {
        nextGrid[r] = [...nextGrid[r + 1]];
      }

      // Add new row at bottom
      nextGrid[ROWS - 1] = Array.from({ length: COLS }, () => createCell());

      return nextGrid;
    });
  }, []);

  const handleCellClick = (r: number, c: number) => {
    if (status !== 'playing') return;
    const cell = grid[r][c];
    if (!cell) return;

    const isAlreadySelected = selected.some(s => s.r === r && s.c === c);
    let newSelected;

    if (isAlreadySelected) {
      newSelected = selected.filter(s => !(s.r === r && s.c === c));
    } else {
      newSelected = [...selected, { r, c }];
    }

    const currentSum = newSelected.reduce((sum, s) => sum + (grid[s.r][s.c]?.value || 0), 0);

    if (currentSum === target) {
      // Success!
      setScore(prev => prev + (newSelected.length * 10));
      
      // Remove cells
      const nextGrid = grid.map(row => [...row]);
      newSelected.forEach(s => {
        nextGrid[s.r][s.c] = null;
      });

      // Gravity: make cells fall down
      for (let c = 0; c < COLS; c++) {
        let emptyRow = ROWS - 1;
        for (let r = ROWS - 1; r >= 0; r--) {
          if (nextGrid[r][c] !== null) {
            const temp = nextGrid[r][c];
            nextGrid[r][c] = null;
            nextGrid[emptyRow][c] = temp;
            emptyRow--;
          }
        }
      }

      setGrid(nextGrid);
      setTarget(generateTarget());
      setSelected([]);
      setTimeLeft(TIME_MODE_LIMIT);
      
      confetti({
        particleCount: 40,
        spread: 70,
        origin: { y: 0.6 },
        colors: ['#10b981', '#34d399', '#6ee7b7']
      });

      if (mode === 'classic') {
        addRow();
      }
    } else if (currentSum > target) {
      // Failed - reset selection
      setSelected([]);
    } else {
      setSelected(newSelected);
    }
  };

  // --- Effects ---

  useEffect(() => {
    if (status === 'playing' && mode === 'time') {
      timerRef.current = setInterval(() => {
        setTimeLeft(prev => {
          if (prev <= 1) {
            addRow();
            return TIME_MODE_LIMIT;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [status, mode, addRow]);

  useEffect(() => {
    if (score > highScore) {
      setHighScore(score);
      localStorage.setItem('sum-burst-highscore', score.toString());
    }
  }, [score, highScore]);

  // --- Render Helpers ---

  const renderMenu = () => (
    <div className="flex flex-col items-center justify-center min-h-screen bg-[#E4E3E0] p-6">
      <motion.div 
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        className="w-full max-w-md bg-white rounded-[32px] p-8 shadow-xl border border-black/5"
      >
        <div className="flex flex-col items-center mb-12">
          <div className="w-20 h-20 bg-emerald-500 rounded-3xl flex items-center justify-center mb-6 shadow-lg shadow-emerald-200 overflow-hidden">
            <img 
              src="https://picsum.photos/seed/horse/200/200" 
              alt="Horse" 
              className="w-full h-full object-cover"
              referrerPolicy="no-referrer"
            />
          </div>
          <h1 className="text-4xl font-bold text-zinc-900 tracking-tight mb-2">JERRY数字爆破</h1>
          <p className="text-zinc-500 text-center italic font-serif">精准数学益智游戏</p>
        </div>

        <div className="space-y-4">
          <button 
            onClick={() => initGame('classic')}
            className="w-full group relative overflow-hidden bg-zinc-900 text-white rounded-2xl p-6 transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            <div className="flex items-center justify-between relative z-10">
              <div className="text-left">
                <span className="block text-lg font-semibold">经典模式</span>
                <span className="text-sm text-zinc-400">成功消除后新增行，挑战生存极限。</span>
              </div>
              <Play className="w-6 h-6 fill-current" />
            </div>
            <div className="absolute inset-0 bg-gradient-to-r from-emerald-500/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
          </button>

          <button 
            onClick={() => initGame('time')}
            className="w-full group relative overflow-hidden bg-white border-2 border-zinc-900 text-zinc-900 rounded-2xl p-6 transition-all hover:scale-[1.02] active:scale-[0.98]"
          >
            <div className="flex items-center justify-between relative z-10">
              <div className="text-left">
                <span className="block text-lg font-semibold">计时模式</span>
                <span className="text-sm text-zinc-500">在倒计时结束前完成，否则方块将堆积。</span>
              </div>
              <Timer className="w-6 h-6" />
            </div>
          </button>
        </div>

        <div className="mt-12 pt-8 border-t border-zinc-100 flex justify-between items-center text-zinc-400">
          <div className="flex items-center gap-2">
            <Trophy className="w-4 h-4" />
            <span className="text-sm font-medium">最高分: {highScore}</span>
          </div>
          <div className="flex gap-4">
            <Info className="w-5 h-5 cursor-help hover:text-zinc-600 transition-colors" />
            <Settings2 className="w-5 h-5 cursor-pointer hover:text-zinc-600 transition-colors" />
          </div>
        </div>
      </motion.div>
    </div>
  );

  const renderGame = () => (
    <div className="min-h-screen bg-[#E4E3E0] flex flex-col items-center p-4 md:p-8">
      {/* Header */}
      <div className="w-full max-w-[400px] flex flex-col gap-4 mb-6">
        <div className="flex justify-between items-center">
          <button 
            onClick={() => setStatus('menu')}
            className="p-2 hover:bg-white rounded-full transition-colors"
          >
            <ChevronLeft className="w-6 h-6 text-zinc-600" />
          </button>
          <div className="flex flex-col items-center">
            <span className="text-[10px] uppercase tracking-widest text-zinc-400 font-bold">当前得分</span>
            <span className="text-2xl font-mono font-bold text-zinc-900">{score.toString().padStart(6, '0')}</span>
          </div>
          <button 
            onClick={() => initGame(mode)}
            className="p-2 hover:bg-white rounded-full transition-colors"
          >
            <RotateCcw className="w-5 h-5 text-zinc-600" />
          </button>
        </div>

        <div className="bg-white rounded-3xl p-6 shadow-sm border border-black/5 flex items-center justify-between relative overflow-hidden">
          <div className="flex flex-col">
            <span className="text-xs font-serif italic text-zinc-400">目标和</span>
            <span className="text-5xl font-bold text-zinc-900 tracking-tighter">{target}</span>
          </div>
          
          <div className="flex flex-col items-end">
            {mode === 'time' ? (
              <>
                <span className="text-xs font-serif italic text-zinc-400">剩余时间</span>
                <div className={cn(
                  "text-3xl font-mono font-bold transition-colors",
                  timeLeft <= 3 ? "text-red-500 animate-pulse" : "text-emerald-500"
                )}>
                  {timeLeft}s
                </div>
              </>
            ) : (
              <>
                <span className="text-xs font-serif italic text-zinc-400">模式</span>
                <span className="text-xl font-bold text-zinc-900">经典模式</span>
              </>
            )}
          </div>

          {/* Progress bar for time mode */}
          {mode === 'time' && (
            <div className="absolute bottom-0 left-0 h-1 bg-zinc-100 w-full">
              <motion.div 
                initial={false}
                animate={{ width: `${(timeLeft / TIME_MODE_LIMIT) * 100}%` }}
                className={cn(
                  "h-full transition-colors",
                  timeLeft <= 3 ? "bg-red-500" : "bg-emerald-500"
                )}
              />
            </div>
          )}
        </div>
      </div>

      {/* Grid Container */}
      <div className="relative bg-zinc-200/50 p-2 rounded-[32px] shadow-inner border border-black/5">
        <div 
          className="grid gap-1.5"
          style={{ 
            gridTemplateColumns: `repeat(${COLS}, 1fr)`,
            gridTemplateRows: `repeat(${ROWS}, 1fr)`,
            width: 'min(90vw, 380px)',
            height: 'min(140vw, 580px)'
          }}
        >
          {grid.map((row, r) => 
            row.map((cell, c) => (
              <div key={`${r}-${c}`} className="relative">
                <AnimatePresence mode="popLayout">
                  {cell && (
                    <motion.button
                      layoutId={cell.id}
                      initial={{ scale: 0.8, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={{ scale: 0.5, opacity: 0 }}
                      onClick={() => handleCellClick(r, c)}
                      className={cn(
                        "w-full h-full rounded-xl flex items-center justify-center text-xl font-bold transition-all duration-200",
                        selected.some(s => s.r === r && s.c === c)
                          ? "bg-emerald-500 text-white shadow-lg shadow-emerald-200 -translate-y-1"
                          : "bg-white text-zinc-800 shadow-sm hover:bg-zinc-50 active:scale-95",
                        r === 0 && cell !== null && "border-2 border-red-200"
                      )}
                    >
                      {cell.value}
                    </motion.button>
                  )}
                </AnimatePresence>
              </div>
            ))
          )}
        </div>

        {/* Selection Indicator */}
        <div className="absolute -bottom-12 left-0 w-full flex justify-center gap-2">
          {selected.map((s, i) => (
            <motion.div 
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              key={i}
              className="w-8 h-8 rounded-lg bg-emerald-100 border border-emerald-200 flex items-center justify-center text-emerald-700 font-bold text-sm"
            >
              {grid[s.r][s.c]?.value}
            </motion.div>
          ))}
          {selected.length > 0 && (
            <div className="flex items-center text-zinc-400 font-bold ml-2">
              = {selected.reduce((sum, s) => sum + (grid[s.r][s.c]?.value || 0), 0)}
            </div>
          )}
        </div>
      </div>

      {/* Game Over Overlay */}
      <AnimatePresence>
        {status === 'gameover' && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 bg-zinc-900/80 backdrop-blur-sm flex items-center justify-center p-6"
          >
            <motion.div 
              initial={{ scale: 0.9, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              className="bg-white rounded-[40px] p-10 w-full max-w-sm text-center shadow-2xl"
            >
              <div className="w-20 h-20 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-6">
                <Zap className="w-10 h-10 text-red-500" />
              </div>
              <h2 className="text-3xl font-bold text-zinc-900 mb-2">方块触顶！</h2>
              <p className="text-zinc-500 mb-8">数字方块已触顶。你的策略很棒，但网格增长得更快。</p>
              
              <div className="grid grid-cols-2 gap-4 mb-8">
                <div className="bg-zinc-50 p-4 rounded-2xl">
                  <span className="block text-xs uppercase tracking-widest text-zinc-400 font-bold mb-1">得分</span>
                  <span className="text-2xl font-bold text-zinc-900">{score}</span>
                </div>
                <div className="bg-zinc-50 p-4 rounded-2xl">
                  <span className="block text-xs uppercase tracking-widest text-zinc-400 font-bold mb-1">最高分</span>
                  <span className="text-2xl font-bold text-zinc-900">{highScore}</span>
                </div>
              </div>

              <div className="space-y-3">
                <button 
                  onClick={() => initGame(mode)}
                  className="w-full bg-zinc-900 text-white rounded-2xl py-4 font-bold hover:bg-zinc-800 transition-colors"
                >
                  再次挑战
                </button>
                <button 
                  onClick={() => setStatus('menu')}
                  className="w-full bg-white border border-zinc-200 text-zinc-600 rounded-2xl py-4 font-bold hover:bg-zinc-50 transition-colors"
                >
                  返回主菜单
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );

  return (
    <div className="font-sans text-zinc-900 selection:bg-emerald-100 selection:text-emerald-900">
      {status === 'menu' ? renderMenu() : renderGame()}
    </div>
  );
}
