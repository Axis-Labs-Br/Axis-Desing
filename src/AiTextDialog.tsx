import { useEffect, useRef, useState } from 'react';
import { ArrowUp, Check, LoaderCircle, Sparkles } from 'lucide-react';
import { Modal } from './ui';
import './ai-text.css';

export function AiTextDialog({
  text,
  onClose,
  onApply,
}: {
  text: string;
  onClose: () => void;
  onApply: (text: string) => void;
}) {
  const [instruction, setInstruction] = useState('');
  const [result, setResult] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const request = useRef<AbortController | null>(null);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      request.current?.abort();
    };
  }, []);
  async function generate(value = instruction) {
    if (value.trim().length < 3 || busy) return;
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setError('');
    setInstruction(value);
    setResult('');
    try {
      const response = await fetch('/api/ai/text', {
        method: 'POST',
        credentials: 'same-origin',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, instruction: value }),
        signal: controller.signal,
      });
      const data = await response.json();
      if (!response.ok) throw new Error(data.error || 'Não foi possível melhorar o texto.');
      if (typeof data.text !== 'string' || !data.text.trim() || data.text.length > 12000)
        throw new Error('A IA retornou um texto inválido. Tente novamente.');
      if (!controller.signal.aborted && mounted.current) setResult(data.text);
    } catch (err) {
      if (!controller.signal.aborted && mounted.current)
        setError(err instanceof Error ? err.message : 'Não foi possível melhorar o texto.');
    } finally {
      if (mounted.current && request.current === controller) setBusy(false);
    }
  }
  return (
    <Modal
      className="ai-text-dialog"
      title="IA para este texto"
      subtitle="Peça uma alteração e revise antes de aplicar."
      onClose={onClose}
    >
      <div className="ai-text-source">
        <Sparkles size={15} />
        <span>{text}</span>
      </div>
      <div className="ai-text-suggestions" aria-label="Sugestões para o texto">
        {['Melhorar texto', 'Resumir', 'Corrigir ortografia', 'Tom profissional'].map((label) => (
          <button type="button" key={label} disabled={busy} onClick={() => void generate(label)}>
            {label}
          </button>
        ))}
      </div>
      <form
        className="ai-text-prompt"
        onSubmit={(event) => {
          event.preventDefault();
          void generate();
        }}
      >
        <textarea
          data-autofocus
          aria-label="O que a IA deve fazer com o texto?"
          placeholder="Ex.: deixe mais claro e profissional"
          maxLength={1500}
          value={instruction}
          disabled={busy}
          onChange={(event) => setInstruction(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              void generate();
            }
          }}
        />
        <button
          className="ai-text-send"
          type="submit"
          aria-label="Enviar pedido de texto à IA"
          disabled={busy || instruction.trim().length < 3}
        >
          {busy ? <LoaderCircle size={18} className="ai-text-spin" /> : <ArrowUp size={18} />}
        </button>
      </form>
      {busy && (
        <div className="ai-text-progress" role="status">
          Melhorando seu texto…{' '}
          <button
            type="button"
            onClick={() => {
              request.current?.abort();
              setBusy(false);
            }}
          >
            Cancelar
          </button>
        </div>
      )}
      {error && (
        <p className="ai-text-error" role="alert">
          {error}
        </p>
      )}
      {result && (
        <div className="ai-text-result">
          <label>
            Revise a sugestão
            <textarea
              aria-label="Sugestão da IA"
              maxLength={12000}
              value={result}
              onChange={(event) => setResult(event.target.value)}
            />
          </label>
          <button
            className="primary"
            type="button"
            disabled={busy || !result.trim()}
            onClick={() => {
              try {
                onApply(result);
                onClose();
              } catch (err) {
                setError(
                  err instanceof Error ? err.message : 'Não foi possível aplicar a alteração.',
                );
              }
            }}
          >
            <Check size={16} /> Aplicar ao texto selecionado
          </button>
        </div>
      )}
    </Modal>
  );
}
