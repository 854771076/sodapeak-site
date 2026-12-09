'use client';
import { useEffect } from 'react';

export function SiteInteractions() {
  useEffect(() => {
    const click = (event: MouseEvent) => {
      if (!(event.target instanceof Element)) return;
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
    return () => document.removeEventListener('click', click);
  }, []);
  return null;
}
