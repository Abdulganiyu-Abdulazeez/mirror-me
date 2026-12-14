import React, { useState, useRef, useEffect } from 'react';
import { Play, Pause } from 'lucide-react';

interface AudioPlayerProps {
  src?: string;
}

const formatTime = (secs: number) => {
  if (!isFinite(secs) || secs <= 0) return '0:00';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s.toString().padStart(2, '0')}`;
};

export const AudioPlayer: React.FC<AudioPlayerProps> = ({ src }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    setIsPlaying(false);
    setCurrentTime(0);

    // MediaRecorder webm files often report Infinity until seeked to the end.
    const onMeta = () => {
      if (isFinite(audio.duration)) {
        setDuration(audio.duration);
      } else {
        audio.currentTime = 1e6;
        audio.addEventListener('timeupdate', function fix() {
          audio.removeEventListener('timeupdate', fix);
          if (isFinite(audio.duration)) setDuration(audio.duration);
          audio.currentTime = 0;
        });
      }
    };
    const onTime = () => setCurrentTime(audio.currentTime);
    const onEnd = () => { setIsPlaying(false); setCurrentTime(0); };
    const onDuration = () => { if (isFinite(audio.duration)) setDuration(audio.duration); };

    audio.addEventListener('loadedmetadata', onMeta);
    audio.addEventListener('durationchange', onDuration);
    audio.addEventListener('timeupdate', onTime);
    audio.addEventListener('ended', onEnd);
    return () => {
      audio.removeEventListener('loadedmetadata', onMeta);
      audio.removeEventListener('durationchange', onDuration);
      audio.removeEventListener('timeupdate', onTime);
      audio.removeEventListener('ended', onEnd);
    };
  }, [src]);

  const togglePlay = () => {
    const audio = audioRef.current;
    if (!audio) return;
    if (isPlaying) {
      audio.pause();
      setIsPlaying(false);
    } else {
      audio.play().then(() => setIsPlaying(true)).catch(() => {});
    }
  };

  const handleSeek = (e: React.ChangeEvent<HTMLInputElement>) => {
    const time = Number(e.target.value);
    setCurrentTime(time);
    if (audioRef.current) audioRef.current.currentTime = time;
  };

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <div className="w-full flex items-center gap-3 rounded-xl bg-raised border border-line p-2 pr-3">
      <audio ref={audioRef} src={src || undefined} preload="metadata" />
      <button
        type="button"
        onClick={togglePlay}
        aria-label={isPlaying ? 'Pause' : 'Play'}
        className="w-10 h-10 rounded-lg bg-accent-strong hover:bg-[#6a70f5] text-white flex items-center justify-center shrink-0 transition-colors"
      >
        {isPlaying ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 fill-current ml-0.5" />}
      </button>

      <div className="relative flex-1 h-6 flex items-center">
        <div className="w-full h-1.5 rounded-full bg-line overflow-hidden">
          <div className="h-full bg-accent rounded-full" style={{ width: `${progress}%` }} />
        </div>
        <input
          type="range"
          min={0}
          max={duration || 0}
          step={0.1}
          value={currentTime}
          onChange={handleSeek}
          aria-label="Seek"
          className="absolute inset-0 w-full opacity-0 cursor-pointer"
        />
      </div>

      <span className="text-xs text-muted tabular-nums shrink-0 w-[72px] text-right">
        {formatTime(currentTime)} / {formatTime(duration)}
      </span>
    </div>
  );
};

export default AudioPlayer;
