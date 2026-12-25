import { useEffect, useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import * as Popover from '@radix-ui/react-popover';
import { motion } from 'motion/react';

/** Render outside preview paint containment using Radix Popover positioning and Motion spring. */
export function CardActionsMenu({ anchor, label, children, onClose }: {
  anchor: HTMLButtonElement | null;
  label: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const menu = useRef<HTMLDivElement>(null);
  const close = useRef(onClose);
  close.current = onClose;

  const virtualRef = useMemo(
    () => ({
      current: anchor,
    }),
    [anchor],
  );

  useEffect(() => {
    const scroll = (event: Event) => {
      if (!(event.target instanceof Node) || !menu.current?.contains(event.target)) {
        close.current();
      }
    };
    const keyboard = (event: KeyboardEvent) => {
      if (!['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(event.key)) return;
      const buttons = Array.from(menu.current?.querySelectorAll<HTMLButtonElement>('button:not(:disabled)') ?? []);
      if (!buttons.length) return;
      event.preventDefault();
      const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
      const next =
        event.key === 'Home'
          ? 0
          : event.key === 'End'
            ? buttons.length - 1
            : current < 0
              ? event.key === 'ArrowDown'
                ? 0
                : buttons.length - 1
              : (current + (event.key === 'ArrowDown' ? 1 : -1) + buttons.length) % buttons.length;
      buttons[next].focus();
    };
    document.addEventListener('keydown', keyboard);
    window.addEventListener('scroll', scroll, true);
    return () => {
      document.removeEventListener('keydown', keyboard);
      window.removeEventListener('scroll', scroll, true);
    };
  }, [anchor]);

  if (!anchor) return null;

  return (
    <Popover.Root
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Popover.Anchor virtualRef={virtualRef} />
      <Popover.Portal>
        <Popover.Content
          ref={menu}
          role="group"
          aria-label={label}
          side="bottom"
          align="end"
          sideOffset={6}
          collisionPadding={12}
          className="dropdown card-actions-menu axis-popover-menu"
          onOpenAutoFocus={(event) => {
            event.preventDefault();
            menu.current?.querySelector<HTMLButtonElement>('button:not(:disabled)')?.focus({ preventScroll: true });
          }}
          onCloseAutoFocus={(event) => {
            event.preventDefault();
            anchor.focus();
          }}
          onInteractOutside={(event) => {
            if (anchor.contains(event.target as Node)) {
              event.preventDefault();
            }
          }}
          onClick={(event) => event.stopPropagation()}
          asChild
        >
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            transition={{ type: 'spring', stiffness: 520, damping: 34, mass: 0.7 }}
          >
            {children}
          </motion.div>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}
