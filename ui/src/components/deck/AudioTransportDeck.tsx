import React, { useEffect, useState } from 'react';
import { IconNext, IconPause, IconPlay, IconPrev } from '../icons/HardwareIcons';
import type { AudioSnapshot, MediaSnapshot } from '../../types/dashboard';
import { sendToHost } from '../../bridge/hostBridge';
import { MixerFader } from '../hardware/MixerFader';

interface AudioTransportDeckProps {
  media: MediaSnapshot | null;
  audio: AudioSnapshot | null;
  onAudioLocalChange: (next: AudioSnapshot) => void;
}

function formatTime(sec: number): string {
  const s = Math.max(0, Math.floor(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

export const AudioTransportDeck: React.FC<AudioTransportDeckProps> = ({
  media,
  audio,
  onAudioLocalChange,
}) => {
  const [localVol, setLocalVol] = useState(audio?.volumePercent ?? 50);
  const [posSec, setPosSec] = useState(media?.positionSeconds ?? 0);

  useEffect(() => {
    if (audio) setLocalVol(audio.volumePercent);
  }, [audio?.volumePercent]);

  useEffect(() => {
    setPosSec(media?.positionSeconds ?? 0);
  }, [media?.positionSeconds, media?.timelineUpdatedAtMs, media?.title, media?.artist]);

  useEffect(() => {
    if (!media?.isPlaying || !media?.durationSeconds || media.durationSeconds <= 0) return;
    const id = window.setInterval(() => {
      setPosSec((prev) => Math.min(media.durationSeconds ?? 0, prev + 1));
    }, 1000);
    return () => window.clearInterval(id);
  }, [media?.isPlaying, media?.durationSeconds]);

  const hasSession = Boolean(media?.hasSession);
  const muted = Boolean(audio?.isMuted) || localVol === 0;
  const duration = media?.durationSeconds ?? 0;
  const progressPct = duration > 0 ? Math.max(0, Math.min(100, (posSec / duration) * 100)) : 0;

  const handleVolumeChange = (volume: number) => {
    setLocalVol(volume);
    if (audio) {
      onAudioLocalChange({ ...audio, volumePercent: volume, isMuted: volume === 0 });
    }
    sendToHost('audio:setVolume', { volume });
  };

  return (
    <section className="module-plate">
      <div className="module-head">
        <div className="silkscreen" style={{ flexShrink: 0 }}>
          <span className={`led-pip${media?.isPlaying ? ' ok' : ''}`} />
          <span>AUD-03 //</span>
          <strong>{hasSession ? (media?.appName || 'TRANSPORT') : 'TRANSPORT IDLE'}</strong>
        </div>
        <span
          className="silkscreen"
          style={{
            fontSize: 9.5,
            flex: 1,
            minWidth: 0,
            display: 'block',
            textAlign: 'right',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            whiteSpace: 'nowrap',
          }}
          title={audio?.deviceName}
        >
          {audio?.deviceName || 'OUTPUT'}
        </span>
      </div>

      <div className="audio-split">
        <div className="transport-col">
          <div className="oled-well" style={{ padding: 10 }}>
            <div className="media-row">
              <div className="album-plate">
                {media?.thumbnailDataUrl ? (
                  <img src={media.thumbnailDataUrl} alt="" />
                ) : (
                  <div className="disc-mark">
                    <span className="disc-core" />
                  </div>
                )}
              </div>
              <div className="media-info">
                <div className="silkscreen" style={{ fontSize: 9 }}>
                  {media?.isPlaying ? 'PLAYING' : hasSession ? 'PAUSED' : 'STANDBY'}
                </div>
                <div className="media-track">
                  {hasSession ? media?.title || 'Untitled Track' : 'No Active Media'}
                </div>
                <div className="media-artist">
                  {hasSession ? media?.artist || media?.album || 'Unknown Artist' : 'Spotify · YouTube · VLC'}
                </div>
                {hasSession && duration > 0 && (
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 4, marginTop: 4 }}>
                    <div style={{ height: 3, width: '100%', background: '#1B1E25', borderRadius: 2, overflow: 'hidden' }}>
                      <div style={{ height: '100%', width: `${progressPct}%`, background: 'var(--accent)' }} />
                    </div>
                    <div className="mono" style={{ display: 'flex', justifyContent: 'space-between', fontSize: 10, color: 'var(--ink-silk)' }}>
                      <span>{formatTime(posSec)}</span>
                      <span>{formatTime(duration)}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="transport-keys">
            <button
              type="button"
              className="keycap"
              disabled={!hasSession}
              aria-label="Previous track"
              onClick={() => sendToHost('media:command', { command: 'previous' })}
            >
              <IconPrev size={14} />
              <span>PREV</span>
            </button>
            <button
              type="button"
              className={`keycap${media?.isPlaying ? ' active' : ''}`}
              disabled={!hasSession}
              aria-label={media?.isPlaying ? 'Pause' : 'Play'}
              onClick={() => sendToHost('media:command', { command: 'playpause' })}
            >
              <span className={`led-pip${media?.isPlaying ? ' on' : ''}`} />
              {media?.isPlaying ? <IconPause size={14} /> : <IconPlay size={14} />}
              <span>{media?.isPlaying ? 'PAUSE' : 'PLAY'}</span>
            </button>
            <button
              type="button"
              className="keycap"
              disabled={!hasSession}
              aria-label="Next track"
              onClick={() => sendToHost('media:command', { command: 'next' })}
            >
              <span>NEXT</span>
              <IconNext size={14} />
            </button>
          </div>
        </div>

        <MixerFader
          value={localVol}
          muted={muted}
          onChange={handleVolumeChange}
          onToggleMute={() => sendToHost('audio:toggleMute')}
        />
      </div>
    </section>
  );
};
