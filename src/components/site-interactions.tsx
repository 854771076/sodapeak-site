'use client';
import { useEffect } from 'react';
import { VslPlayback } from './vsl-playback';

export function SiteInteractions() {
  useEffect(() => {
    const header = document.querySelector<HTMLElement>('.site-header-inner');
    const menu = header?.querySelector<HTMLButtonElement>('.mobile-menu-toggle');
    const setMenuOpen = (open: boolean) => {
      header?.classList.toggle('menu-open', open);
      menu?.setAttribute('aria-expanded', String(open));
      menu?.setAttribute('aria-label', open ? 'Close navigation menu' : 'Open navigation menu');
    };
    const toggleMenu = () => setMenuOpen(menu?.getAttribute('aria-expanded') !== 'true');
    const closeOutside = (event: PointerEvent) => {
      if (event.target instanceof Node && !header?.contains(event.target)) setMenuOpen(false);
    };
    const escapeMenu = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && menu?.getAttribute('aria-expanded') === 'true') {
        setMenuOpen(false);
        menu.focus();
      }
    };
    const mobile = window.matchMedia('(max-width: 1080px)');
    const resetMenu = () => setMenuOpen(false);
    menu?.addEventListener('click', toggleMenu);
    mobile.addEventListener('change', resetMenu);
    document.addEventListener('pointerdown', closeOutside);
    document.addEventListener('keydown', escapeMenu);
    const click = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
      if (event.target.closest('.site-nav a')) setMenuOpen(false);
      const button = event.target.closest<HTMLButtonElement>('.faq-trigger');
      if (!button) return;
      const item = button.closest('.faq-item');
      const open = button.getAttribute('aria-expanded') !== 'true';
      item?.classList.toggle('open', open);
      button.setAttribute('aria-expanded', String(open));
    };
    document.querySelectorAll<HTMLElement>('.faq-trigger').forEach((button, index) => {
      const body = button.closest('.faq-item')?.querySelector('.faq-body');
      if (body) { body.id = `faq-answer-${index}`; button.setAttribute('aria-controls', body.id); }
    });
    document.addEventListener('click', click);
    return () => {
      document.removeEventListener('click', click);
      document.removeEventListener('pointerdown', closeOutside);
      document.removeEventListener('keydown', escapeMenu);
      mobile.removeEventListener('change', resetMenu);
      menu?.removeEventListener('click', toggleMenu);
      setMenuOpen(false);
    };
  }, []);
  return <VslPlayback />;
}
