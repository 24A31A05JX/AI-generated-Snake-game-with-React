import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Play, Pause, SkipForward, SkipBack, RotateCcw, ArrowUp, ArrowDown, ArrowLeft, ArrowRight } from 'lucide-react';

type Particle = { x: number; y: number; vx: number; vy: number; life: number; color: string };
type Point = { x: number; y: number };

const GRID_SIZE = 20;
const CELL_SIZE = 20;
const GAME_SPEED = 70;

const TRACKS = [
  { title: "NEON_DRIVE.MP3", url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3" },
  { title: "CYBER_LOOP.MP3", url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3" },
  { title: "DIGITAL_HORIZON.MP3", url: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-3.mp3" },
];

class GameEngine {
  snake: Point[] = [{x: 10, y: 10}, {x: 10, y: 11}, {x: 10, y: 12}];
  dir: Point = {x: 0, y: -1};
  nextDir: Point = {x: 0, y: -1};
  food: Point = {x: 5, y: 5};
  particles: Particle[] = [];
  score: number = 0;
  gameOver: boolean = false;
  lastTick: number = 0;
  isRunning: boolean = false;
  
  onScoreUpdate: (score: number) => void;
  onGameOver: () => void;
  onShake: () => void;

  constructor(onScoreUpdate: (score: number) => void, onGameOver: () => void, onShake: () => void) {
    this.onScoreUpdate = onScoreUpdate;
    this.onGameOver = onGameOver;
    this.onShake = onShake;
    this.spawnFood();
  }

  spawnFood() {
    while (true) {
      this.food = {
        x: Math.floor(Math.random() * GRID_SIZE),
        y: Math.floor(Math.random() * GRID_SIZE)
      };
      // eslint-disable-next-line no-loop-func
      if (!this.snake.some(s => s.x === this.food.x && s.y === this.food.y)) break;
    }
  }

  spawnParticles(x: number, y: number, color: string, count: number) {
    for (let i = 0; i < count; i++) {
      this.particles.push({
        x: x * CELL_SIZE + CELL_SIZE/2,
        y: y * CELL_SIZE + CELL_SIZE/2,
        vx: (Math.random() - 0.5) * 12,
        vy: (Math.random() - 0.5) * 12,
        life: 1.0,
        color
      });
    }
  }

  update(time: number) {
    if (this.gameOver || !this.isRunning) return;

    this.particles.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.life -= 0.04;
    });
    this.particles = this.particles.filter(p => p.life > 0);

    if (time - this.lastTick > GAME_SPEED) {
      this.lastTick = time;
      this.dir = this.nextDir;

      const head = this.snake[0];
      const newHead = { x: head.x + this.dir.x, y: head.y + this.dir.y };

      if (newHead.x < 0 || newHead.x >= GRID_SIZE || newHead.y < 0 || newHead.y >= GRID_SIZE) {
        this.die();
        return;
      }

      if (this.snake.some(s => s.x === newHead.x && s.y === newHead.y)) {
        this.die();
        return;
      }

      this.snake.unshift(newHead);

      if (newHead.x === this.food.x && newHead.y === this.food.y) {
        this.score += 10;
        this.onScoreUpdate(this.score);
        this.onShake();
        this.spawnParticles(this.food.x, this.food.y, '#ff00c1', 20);
        this.spawnFood();
      } else {
        this.snake.pop();
      }
    }
  }

  die() {
    this.gameOver = true;
    this.isRunning = false;
    this.onShake();
    this.spawnParticles(this.snake[0].x, this.snake[0].y, '#00fff9', 40);
    this.onGameOver();
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.clearRect(0, 0, GRID_SIZE * CELL_SIZE, GRID_SIZE * CELL_SIZE);

    ctx.strokeStyle = 'rgba(0, 255, 249, 0.05)';
    ctx.lineWidth = 1;
    for(let i=0; i<=GRID_SIZE; i++) {
      ctx.beginPath(); ctx.moveTo(i*CELL_SIZE, 0); ctx.lineTo(i*CELL_SIZE, GRID_SIZE*CELL_SIZE); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, i*CELL_SIZE); ctx.lineTo(GRID_SIZE*CELL_SIZE, i*CELL_SIZE); ctx.stroke();
    }

    ctx.fillStyle = '#ff00c1';
    ctx.shadowColor = '#ff00c1';
    ctx.shadowBlur = 15;
    ctx.fillRect(this.food.x * CELL_SIZE + 2, this.food.y * CELL_SIZE + 2, CELL_SIZE - 4, CELL_SIZE - 4);
    ctx.shadowBlur = 0;

    this.snake.forEach((segment, idx) => {
      const intensity = 1 - (idx / this.snake.length) * 0.8;
      ctx.fillStyle = `rgba(0, 255, 249, ${intensity})`;
      ctx.shadowColor = '#00fff9';
      ctx.shadowBlur = idx === 0 ? 20 : 10 * intensity;
      ctx.fillRect(segment.x * CELL_SIZE + 1, segment.y * CELL_SIZE + 1, CELL_SIZE - 2, CELL_SIZE - 2);
    });
    ctx.shadowBlur = 0;

    this.particles.forEach(p => {
      ctx.fillStyle = p.color;
      ctx.globalAlpha = p.life;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = 10;
      ctx.fillRect(p.x, p.y, 4, 4);
    });
    ctx.globalAlpha = 1.0;
    ctx.shadowBlur = 0;
  }
}

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const engineRef = useRef<GameEngine | null>(null);
  const reqRef = useRef<number>(0);

  const [score, setScore] = useState(0);
  const [gameOver, setGameOver] = useState(false);
  const [isShaking, setIsShaking] = useState(false);
  const [isGameRunning, setIsGameRunning] = useState(false);

  const [currentTrackIndex, setCurrentTrackIndex] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const audioRef = useRef<HTMLAudioElement>(null);

  const handleShake = useCallback(() => {
    setIsShaking(true);
    setTimeout(() => setIsShaking(false), 300);
  }, []);

  const handleScore = useCallback((s: number) => setScore(s), []);
  const handleGameOver = useCallback(() => setGameOver(true), []);

  const initGame = useCallback(() => {
    engineRef.current = new GameEngine(handleScore, handleGameOver, handleShake);
    setScore(0);
    setGameOver(false);
    setIsGameRunning(true);
    engineRef.current.isRunning = true;
  }, [handleScore, handleGameOver, handleShake]);

  useEffect(() => {
    if (!engineRef.current) {
      engineRef.current = new GameEngine(handleScore, handleGameOver, handleShake);
    }

    const loop = (time: number) => {
      if (engineRef.current && canvasRef.current) {
        const ctx = canvasRef.current.getContext('2d');
        if (ctx) {
          engineRef.current.update(time);
          engineRef.current.draw(ctx);
        }
      }
      reqRef.current = requestAnimationFrame(loop);
    };
    reqRef.current = requestAnimationFrame(loop);

    return () => cancelAnimationFrame(reqRef.current);
  }, [handleScore, handleGameOver, handleShake]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'].includes(e.key)) {
        e.preventDefault();
      }

      if (!engineRef.current) return;

      if (!engineRef.current.isRunning && !engineRef.current.gameOver && ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'w', 'a', 's', 'd'].includes(e.key)) {
        engineRef.current.isRunning = true;
        setIsGameRunning(true);
      }

      const dir = engineRef.current.dir;
      switch (e.key) {
        case 'ArrowUp': case 'w': case 'W':
          if (dir.y !== 1) engineRef.current.nextDir = {x: 0, y: -1}; break;
        case 'ArrowDown': case 's': case 'S':
          if (dir.y !== -1) engineRef.current.nextDir = {x: 0, y: 1}; break;
        case 'ArrowLeft': case 'a': case 'A':
          if (dir.x !== 1) engineRef.current.nextDir = {x: -1, y: 0}; break;
        case 'ArrowRight': case 'd': case 'D':
          if (dir.x !== -1) engineRef.current.nextDir = {x: 1, y: 0}; break;
      }
    };

    window.addEventListener('keydown', handleKeyDown, { passive: false });
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  const togglePlay = () => {
    setIsPlaying(prev => !prev);
  };

  const nextTrack = () => {
    setCurrentTrackIndex((prev) => (prev + 1) % TRACKS.length);
    setIsPlaying(true);
  };

  const prevTrack = () => {
    setCurrentTrackIndex((prev) => (prev - 1 + TRACKS.length) % TRACKS.length);
    setIsPlaying(true);
  };

  useEffect(() => {
    const audio = audioRef.current;
    if (audio) {
      if (isPlaying) {
        const playPromise = audio.play();
        if (playPromise !== undefined) {
          playPromise.catch(e => {
            if (e.name !== 'AbortError') {
              console.error("AUDIO_SYS_ERR", e.message);
              setIsPlaying(false);
            }
          });
        }
      } else {
        audio.pause();
      }
    }
  }, [currentTrackIndex, isPlaying]);

  useEffect(() => {
    const audio = audioRef.current;
    if (audio) {
      const handleEnded = () => nextTrack();
      audio.addEventListener('ended', handleEnded);
      return () => audio.removeEventListener('ended', handleEnded);
    }
  }, []);

  return (
    <div className={`crt tear min-h-screen bg-[#050505] text-[#00fff9] flex flex-col items-center justify-center font-digital selection:bg-[#ff00c1]/30 py-8 px-4 relative overflow-x-hidden ${isShaking ? 'shake' : ''}`}>
      <div className="scanline"></div>
      
      {/* Header / Score */}
      <div className="mb-6 text-center z-10">
        <h1 
          className="text-5xl md:text-7xl font-bold tracking-widest text-transparent bg-clip-text bg-gradient-to-r from-[#00fff9] to-[#ff00c1] drop-shadow-[0_0_15px_rgba(0,255,249,0.8)] mb-2 uppercase glitch-text"
          data-text="CYBER_SNAKE.EXE"
          style={{ WebkitTextStroke: '1px #00fff9' }}
        >
          CYBER_SNAKE.EXE
        </h1>
        <div 
          className="text-6xl md:text-7xl text-[#00fff9] drop-shadow-[0_0_15px_rgba(0,255,249,0.9)] glitch-text"
          data-text={`SEQ: ${score.toString().padStart(4, '0')}`}
        >
          SEQ: {score.toString().padStart(4, '0')}
        </div>
      </div>

      {/* Game Board */}
      <div className="relative z-10">
        <canvas
          ref={canvasRef}
          width={GRID_SIZE * CELL_SIZE}
          height={GRID_SIZE * CELL_SIZE}
          className="bg-[#020202] border-4 border-[#ff00c1] shadow-[0_0_40px_rgba(255,0,193,0.4)]"
          style={{ 
            width: 'min(90vw, 400px)',
            height: 'min(90vw, 400px)',
            imageRendering: 'pixelated'
          }}
        />

        {/* Game Over Overlay */}
        {gameOver && (
          <div className="absolute inset-0 bg-[#050505]/90 flex flex-col items-center justify-center border-4 border-[#ff00c1] z-20">
            <h2 
              className="text-5xl font-bold text-[#ff00c1] mb-4 drop-shadow-[0_0_20px_rgba(255,0,193,0.8)] glitch-text uppercase"
              data-text="FATAL_EXCEPTION"
            >
              FATAL_EXCEPTION
            </h2>
            <p className="text-2xl text-[#00fff9] mb-8">FINAL_SEQ: {score}</p>
            <button 
              onClick={initGame}
              className="flex items-center gap-2 px-8 py-4 bg-transparent border-2 border-[#00fff9] text-[#00fff9] hover:bg-[#00fff9] hover:text-[#050505] transition-all duration-100 shadow-[0_0_15px_rgba(0,255,249,0.4)] hover:shadow-[0_0_30px_rgba(0,255,249,1)] font-bold tracking-widest uppercase text-xl"
            >
              <RotateCcw size={24} />
              INIT_REBOOT
            </button>
          </div>
        )}

        {/* Start Prompt */}
        {!isGameRunning && !gameOver && (
          <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none z-20 bg-[#050505]/60">
            <div className="flex flex-col items-center gap-2 animate-pulse">
              <div className="p-3 border-2 border-[#00fff9] text-[#00fff9] shadow-[0_0_20px_rgba(0,255,249,0.8)] bg-[#050505]">
                <ArrowUp size={32} />
              </div>
              <div className="flex gap-2">
                <div className="p-3 border-2 border-[#00fff9] text-[#00fff9] shadow-[0_0_20px_rgba(0,255,249,0.8)] bg-[#050505]">
                  <ArrowLeft size={32} />
                </div>
                <div className="p-3 border-2 border-[#00fff9] text-[#00fff9] shadow-[0_0_20px_rgba(0,255,249,0.8)] bg-[#050505]">
                  <ArrowDown size={32} />
                </div>
                <div className="p-3 border-2 border-[#00fff9] text-[#00fff9] shadow-[0_0_20px_rgba(0,255,249,0.8)] bg-[#050505]">
                  <ArrowRight size={32} />
                </div>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Music Player */}
      <div className="mt-8 w-full max-w-md bg-[#020202] border-2 border-[#00fff9] p-4 shadow-[0_0_20px_rgba(0,255,249,0.2)] z-10">
        <audio ref={audioRef} src={TRACKS[currentTrackIndex].url} preload="auto" />
        
        <div className="flex items-center justify-between mb-4 border-b border-[#00fff9]/30 pb-2">
          <div className="flex flex-col">
            <span className="text-sm text-[#ff00c1] uppercase tracking-widest">
              {isPlaying ? "AUDIO_SYS_ACTIVE" : "AUDIO_SYS_STANDBY"}
            </span>
            <span className="text-xl font-bold text-[#00fff9] drop-shadow-[0_0_8px_rgba(0,255,249,0.8)]">
              &gt; {TRACKS[currentTrackIndex].title}
            </span>
          </div>
          
          {/* Equalizer Animation */}
          <div className="flex items-end gap-1 h-8 w-16">
            {[1, 2, 3, 4, 5].map((bar) => (
              <div 
                key={bar}
                className={`w-2 bg-[#ff00c1] shadow-[0_0_10px_rgba(255,0,193,0.8)] ${isPlaying ? 'animate-equalizer' : 'h-1'}`}
                style={{
                  animationDuration: `${0.2 + Math.random() * 0.3}s`,
                  animationDelay: `${Math.random() * 0.5}s`
                }}
              />
            ))}
          </div>
        </div>

        <div className="flex items-center justify-center gap-8">
          <button 
            onClick={prevTrack}
            className="p-2 text-[#00fff9] hover:text-[#ff00c1] transition-colors hover:drop-shadow-[0_0_10px_rgba(255,0,193,0.8)]"
          >
            <SkipBack size={28} />
          </button>
          
          <button 
            onClick={togglePlay}
            className="p-4 bg-[#00fff9] text-[#050505] hover:bg-[#ff00c1] hover:text-white transition-all shadow-[0_0_20px_rgba(0,255,249,0.6)] hover:shadow-[0_0_30px_rgba(255,0,193,0.9)]"
          >
            {isPlaying ? <Pause size={28} fill="currentColor" /> : <Play size={28} fill="currentColor" className="ml-1" />}
          </button>
          
          <button 
            onClick={nextTrack}
            className="p-2 text-[#00fff9] hover:text-[#ff00c1] transition-colors hover:drop-shadow-[0_0_10px_rgba(255,0,193,0.8)]"
          >
            <SkipForward size={28} />
          </button>
        </div>
      </div>
    </div>
  );
}
