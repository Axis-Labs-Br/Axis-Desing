import { useMemo, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { Check, Copy, Globe2, Link2, LoaderCircle, LockKeyhole, ShieldCheck, UsersRound } from 'lucide-react';
import type { DesignDocument } from './model';
import { setDesignVisibility } from './accountApi';
import { Modal } from './ui';

type Visibility = 'private' | 'link' | 'public';
interface Props {
  document: DesignDocument;
  onClose: () => void;
  onUpdated: (doc: DesignDocument) => void;
  toast: (message: string) => void;
}

const CHOICES: { id: Visibility; title: string; description: string; Icon: typeof LockKeyhole }[] = [
  { id: 'private', title: 'Privado', description: 'Só você pode abrir este design.', Icon: LockKeyhole },
  { id: 'link', title: 'Qualquer pessoa com o link', description: 'Quem receber o link pode visualizar, sem editar.', Icon: Link2 },
  { id: 'public', title: 'Público', description: 'Disponível por um endereço público, só para visualização.', Icon: Globe2 },
];

export function ShareDialog({ document, onClose, onUpdated, toast }: Props) {
  const [visibility, setVisibility] = useState<Visibility>(document.visibility ?? 'private');
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState('');

  const url = useMemo(() => {
    if (visibility === 'link' && document.shareId) return `${location.origin}/share/${document.shareId}`;
    if (visibility === 'public') return `${location.origin}/public/${document.id}`;
    return '';
  }, [visibility, document.id, document.shareId]);

  const save = async () => {
    setBusy(true);
    setError('');
    try {
      const result = await setDesignVisibility(document.id, visibility);
      onUpdated(result.document);
      toast(visibility === 'private' ? 'Design definido como privado.' : 'Acesso ao design atualizado.');
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível atualizar o compartilhamento.');
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('O navegador não permitiu copiar. Selecione e copie o link manualmente.');
    }
  };

  return (
    <Modal title="Compartilhar design" subtitle={document.title} onClose={onClose} className="axis-share-modal">
      <div className="share-choices" role="radiogroup" aria-label="Quem pode ver este design">
        {CHOICES.map(({ id, title, description, Icon }) => {
          const selected = visibility === id;
          return (
            <motion.button
              key={id}
              type="button"
              className={`share-choice ${selected ? 'selected' : ''}`}
              role="radio"
              aria-checked={selected}
              onClick={() => setVisibility(id)}
              whileTap={{ scale: 0.99 }}
              transition={{ type: 'spring', stiffness: 520, damping: 36 }}
            >
              <span className={`share-choice-icon ${id}`}><Icon size={18} /></span>
              <span>
                <strong>{title}</strong>
                <small>{description}</small>
              </span>
              <i aria-hidden="true">
                {selected && (
                  <motion.span
                    layoutId="share-choice-dot"
                    className="share-choice-dot"
                    transition={{ type: 'spring', stiffness: 540, damping: 34 }}
                  />
                )}
              </i>
            </motion.button>
          );
        })}
      </div>

      <div className="share-security">
        <ShieldCheck size={17} />
        <span>O link abre uma prévia protegida contra edição. Você pode revogar o acesso quando quiser.</span>
      </div>

      <AnimatePresence initial={false}>
        {url && (
          <motion.div
            key="share-link-box"
            className="share-link-box"
            initial={{ opacity: 0, height: 0, marginBottom: 0 }}
            animate={{ opacity: 1, height: 'auto', marginBottom: 18 }}
            exit={{ opacity: 0, height: 0, marginBottom: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            style={{ overflow: 'hidden' }}
          >
            <label htmlFor="share-url">Link de visualização</label>
            <div>
              <input id="share-url" readOnly value={url} onFocus={(event) => event.currentTarget.select()} />
              <button type="button" className={`secondary ${copied ? 'is-copied' : ''}`} onClick={() => void copy()}>
                {copied ? <Check size={15} /> : <Copy size={15} />}
                {copied ? 'Copiado' : 'Copiar'}
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {error && (
          <motion.p
            key="share-error"
            role="alert"
            className="share-error"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
          >
            {error}
          </motion.p>
        )}
      </AnimatePresence>

      <div className="share-footer">
        <div>
          <UsersRound size={16} />
          <span>{visibility === 'private' ? 'Acesso restrito à sua conta' : 'Acesso somente para visualização'}</span>
        </div>
        <button
          type="button"
          className="primary"
          disabled={busy || visibility === (document.visibility ?? 'private')}
          onClick={() => void save()}
        >
          {busy && <LoaderCircle className="spin" size={15} />}
          {busy ? 'Salvando…' : 'Salvar acesso'}
        </button>
      </div>
    </Modal>
  );
}
