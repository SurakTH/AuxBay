import React, { useEffect, useState } from 'react';
import { Pause, Play, SkipBack, SkipForward } from 'lucide-react';
import type { AudioSnapshot, MediaSnapshot } from '../../types/dashboard';
import { sendToHost } from '../../bridge/hostBridge';
import { MixerFader } from '../hardware/MixerFader';

interface AudioTransportDeckProps {
  media: MediaSnapshot | null;
  audio: AudioSnapshot | null;
  onAudioLocalChange: (next: AudioSnapshot) => void;
}

export const AudioTransportDeck: React.FC<AudioTransportDeckProps> = ({
  media,
  audio,
  onAudioLocalChange,
}) => {
  const [localVol, setLocalVol] = useState(audio?.volumePercent ?? 50);

  useEffect(() => {
    if (audio) setLocalVol(audio.volumePercent);
  }, [audio?.volumePercent]);

  const hasSession = Boolean(media?.hasSession);
  const muted = Boolean(audio?.isMuted) || localVol === 0;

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
              <SkipBack size={14} />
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
              {media?.isPlaying ? <Pause size={14} /> : <Play size={14} />}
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
              <SkipForward size={14} />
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
