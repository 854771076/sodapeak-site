'use client';
import { useEffect } from 'react';
import type Hls from 'hls.js';

export function VslPlayback() {
  useEffect(() => {
    const video = document.querySelector<HTMLVideoElement>('.vsl-video');
    const source = video?.querySelector('source')?.src;
    if (!video || !source) return;
    const status = document.querySelector<HTMLElement>('.vsl-video-status');
    const retry = document.querySelector<HTMLButtonElement>('.vsl-video-retry');
    let active = true;
    let player: Hls | undefined;
    let recovered = false;
    const failed = () => {
      if (!active) return;
      if (status) { status.hidden = false; status.textContent = 'The video could not load. Check your connection and try again.'; }
      if (retry) retry.hidden = false;
    };
    const ready = () => {
      if (status) status.hidden = true;
      if (retry) retry.hidden = true;
    };
    const initialize = async () => {
      ready();
      player?.destroy();
      player = undefined;
      recovered = false;
      if (video.canPlayType('application/vnd.apple.mpegurl')) {
        video.src = source;
        video.load();
        return;
      }
      try {
        const { default: Hls } = await import('hls.js');
        if (!active) return;
        if (!Hls.isSupported()) { failed(); return; }
        player = new Hls({ maxBufferLength: 12, maxMaxBufferLength: 24, backBufferLength: 30 });
        player.on(Hls.Events.ERROR, (_event, data) => {
          if (!data.fatal) return;
          if (data.type === Hls.ErrorTypes.MEDIA_ERROR && !recovered) {
            recovered = true;
            player?.recoverMediaError();
          } else { player?.destroy(); player = undefined; failed(); }
        });
        player.loadSource(source);
        player.attachMedia(video);
      } catch { failed(); }
    };
    const nativeError = () => { if (video.canPlayType('application/vnd.apple.mpegurl')) failed(); };
    video.addEventListener('loadeddata', ready);
    video.addEventListener('error', nativeError);
    retry?.addEventListener('click', initialize);
    void initialize();
    return () => {
      active = false;
      player?.destroy();
      video.removeEventListener('loadeddata', ready);
      video.removeEventListener('error', nativeError);
      retry?.removeEventListener('click', initialize);
      video.removeAttribute('src');
      video.load();
    };
  }, []);
  return null;
}
