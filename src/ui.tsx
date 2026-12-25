import { forwardRef, useId } from 'react';
import type { ButtonHTMLAttributes, ReactNode } from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import * as Tooltip from '@radix-ui/react-tooltip';
import { motion } from 'motion/react';
import { X, ArrowUpRight } from 'lucide-react';

export function Logo({ compact = false, monochrome = false }: { compact?: boolean; monochrome?: boolean }) {
  return (
    <span className={`logo${monochrome ? ' logo-monochrome' : ''}`} role="img" aria-label="Axis Design">
      <svg width="30" height="30" viewBox="0 0 32 32" fill="none" aria-hidden="true">
        <rect width="32" height="32" rx="9" fill={monochrome ? 'transparent' : '#242735'} />
        <path
          d="m7 24.5 7.65-16.1a1.48 1.48 0 0 1 2.68 0L25 24.5M10.5 18.5h11"
          stroke={monochrome ? '#000000' : 'white'}
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="23.5" cy="8" r="2" fill={monochrome ? '#000000' : '#6674f5'} />
      </svg>
      {!compact && (
        <span className="logo-word">
          axis<span className="logo-light">design</span>
          <span className="logo-dot">.</span>
        </span>
      )}
    </span>
  );
}

export function LoadingScreen({ label }: { label: string }) {
  return (
    <main className="app-loading axis-loading-screen" role="status" aria-label={label} aria-busy="true">
      <motion.div
        className="axis-loading-card"
        initial={{ opacity: 0, scale: 0.94, y: 10 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 28 }}
      >
        <div className="axis-loading-logo">
          <Logo />
        </div>
        <div className="axis-loading-track" aria-hidden="true">
          <span className="axis-loading-bar" />
        </div>
        <p className="axis-loading-label">{label}</p>
      </motion.div>
    </main>
  );
}

export const IconButton = forwardRef<
  HTMLButtonElement,
  ButtonHTMLAttributes<HTMLButtonElement> & { label: string; children: ReactNode }
>(function IconButton({ label, children, className = '', ...props }, ref) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <button
          ref={ref}
          type="button"
          className={`icon-button ${className}`}
          aria-label={label}
          {...props}
        >
          {children}
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className="axis-tooltip" sideOffset={7} collisionPadding={10}>
          {label}
          <Tooltip.Arrow className="axis-tooltip-arrow" />
        </Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
});

export function Modal({
  title,
  subtitle,
  children,
  onClose,
  wide = false,
  className = '',
}: {
  title: string;
  subtitle?: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
  className?: string;
}) {
  const descriptionId = useId();

  return (
    <Dialog.Root
      open
      onOpenChange={(next) => {
        if (!next) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay asChild>
          <motion.div
            className="modal-backdrop axis-dialog-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
          >
            <Dialog.Content
              aria-describedby={subtitle ? descriptionId : undefined}
              className={`modal axis-dialog-content ${wide ? 'wide' : ''} ${className}`}
              onOpenAutoFocus={(event) => {
                const auto = (event.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>(
                  '[data-autofocus]',
                );
                if (auto) {
                  event.preventDefault();
                  auto.focus();
                }
              }}
              asChild
            >
              <motion.div
                initial={{ opacity: 0, scale: 0.965, y: 12 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                transition={{ type: 'spring', stiffness: 460, damping: 34, mass: 0.85 }}
              >
                <div className="modal-heading">
                  <div>
                    <Dialog.Title asChild>
                      <h2>{title}</h2>
                    </Dialog.Title>
                    {subtitle && (
                      <Dialog.Description asChild>
                        <p id={descriptionId}>{subtitle}</p>
                      </Dialog.Description>
                    )}
                  </div>
                  <IconButton label="Fechar janela" onClick={onClose}>
                    <X size={20} />
                  </IconButton>
                </div>
                {children}
              </motion.div>
            </Dialog.Content>
          </motion.div>
        </Dialog.Overlay>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon: ReactNode;
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <motion.div
      className="empty-state"
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
    >
      <div className="empty-icon">{icon}</div>
      <h3>{title}</h3>
      <p>{description}</p>
      {action}
    </motion.div>
  );
}

export const externalIcon = <ArrowUpRight size={16} />;
