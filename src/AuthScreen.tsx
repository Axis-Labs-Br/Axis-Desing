import { useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { ArrowRight, Check, Eye, EyeOff, Fingerprint, LoaderCircle, LockKeyhole, Mail, Sparkles, UserRound } from 'lucide-react';
import { Logo } from './ui';

interface Props {
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (username: string, email: string, password: string) => Promise<void>;
  pendingPublicImport?: boolean;
}

const EASE = [0.22, 1, 0.36, 1] as const;

export function AuthScreen({ onLogin, onRegister, pendingPublicImport = false }: Props) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const submit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      if (mode === 'register') await onRegister(username, email, password);
      else await onLogin(email, password);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Não foi possível entrar. Tente novamente.');
    } finally {
      setBusy(false);
    }
  };

  const switchMode = (next: 'login' | 'register') => {
    if (next === mode) return;
    setMode(next);
    setError('');
  };

  return (
    <main className="auth-page axis-auth-page">
      <section className="auth-showcase" aria-label="AxisDesign">
        <motion.div
          className="auth-showcase-top"
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE }}
        >
          <Logo />
          <span className="auth-secure">
            <span className="auth-secure-icon"><LockKeyhole size={13} /></span>
            Seu espaço, suas regras
          </span>
        </motion.div>

        <motion.div
          className="auth-showcase-copy"
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.55, delay: 0.08, ease: EASE }}
        >
          <span className="auth-kicker"><Sparkles size={15} /> CRIATIVIDADE COM IDENTIDADE</span>
          <h1>Suas ideias merecem um espaço só delas.</h1>
          <p>Crie, organize e compartilhe seus designs com a privacidade no seu controle.</p>
        </motion.div>

        <motion.div
          className="auth-art"
          aria-hidden="true"
          initial={{ opacity: 0, scale: 0.96, y: 18 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ duration: 0.65, delay: 0.16, ease: EASE }}
        >
          <motion.div
            className="auth-art-card auth-art-one"
            whileHover={{ y: -6, rotate: -1.5 }}
            transition={{ type: 'spring', stiffness: 320, damping: 24 }}
          >
            <span>APRESENTAÇÃO</span>
            <strong>Ideias que<br />movem o futuro.</strong>
            <i />
          </motion.div>
          <motion.div
            className="auth-art-card auth-art-two"
            whileHover={{ y: -8, rotate: 1.5 }}
            transition={{ type: 'spring', stiffness: 320, damping: 24 }}
          >
            <div><span>STUDIO / 026</span><b>FORMA<br />&amp; FUNÇÃO</b></div>
            <i />
          </motion.div>
          <motion.div
            className="auth-art-card auth-art-three"
            whileHover={{ y: -5, rotate: -1 }}
            transition={{ type: 'spring', stiffness: 320, damping: 24 }}
          >
            <i />
            <strong>Design<br />com propósito.</strong>
          </motion.div>
          <span className="auth-art-spark">✦</span>
          <span className="auth-art-caption">IDENTIDADE EM MOVIMENTO</span>
        </motion.div>

        <motion.div
          className="auth-showcase-bottom"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.5, delay: 0.28 }}
        >
          <span><i className="auth-status-icon"><Check size={10} /></i>Privado desde o primeiro projeto</span>
          <span>AXISDESIGN · 2026</span>
        </motion.div>
      </section>

      <section className="auth-form-side">
        <motion.div
          className="auth-form-wrap axis-auth-card"
          initial={{ opacity: 0, y: 18, scale: 0.98 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          transition={{ type: 'spring', stiffness: 360, damping: 30, delay: 0.05 }}
        >
          <div className="auth-mobile-logo"><Logo /></div>

          <AnimatePresence mode="wait" initial={false}>
            <motion.div
              key={mode}
              className="auth-heading"
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.18, ease: EASE }}
            >
              <span className="auth-form-kicker">{mode === 'register' ? 'COMECE POR AQUI' : 'BEM-VINDO DE VOLTA'}</span>
              <h2>{mode === 'register' ? 'Crie sua conta' : 'Entre na sua conta'}</h2>
              <p>{mode === 'register' ? 'Seu espaço criativo fica pronto em instantes.' : 'Acesse seus designs e continue de onde parou.'}</p>
            </motion.div>
          </AnimatePresence>

          <div className="auth-mode-switch axis-segmented" role="tablist" aria-label="Acesso à conta">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className={mode === 'register' ? 'active' : ''}
              onClick={() => switchMode('register')}
            >
              {mode === 'register' && (
                <motion.span
                  layoutId="auth-mode-pill"
                  className="axis-segmented-pill"
                  transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                />
              )}
              <span>Criar conta</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={mode === 'login' ? 'active' : ''}
              onClick={() => switchMode('login')}
            >
              {mode === 'login' && (
                <motion.span
                  layoutId="auth-mode-pill"
                  className="axis-segmented-pill"
                  transition={{ type: 'spring', stiffness: 520, damping: 36 }}
                />
              )}
              <span>Entrar</span>
            </button>
          </div>

          <form className="auth-form" onSubmit={(event) => void submit(event)}>
            <AnimatePresence initial={false}>
              {mode === 'register' && (
                <motion.label
                  key="username-field"
                  initial={{ opacity: 0, height: 0, marginBottom: -14 }}
                  animate={{ opacity: 1, height: 'auto', marginBottom: 0 }}
                  exit={{ opacity: 0, height: 0, marginBottom: -14 }}
                  transition={{ duration: 0.24, ease: EASE }}
                  style={{ overflow: 'hidden' }}
                >
                  Nome de usuário
                  <div className="auth-input">
                    <UserRound size={17} />
                    <span>@</span>
                    <input
                      aria-label="Nome de usuário"
                      autoComplete="username"
                      minLength={3}
                      maxLength={24}
                      required
                      value={username}
                      onChange={(event) => setUsername(event.target.value)}
                      placeholder="seuusuario"
                    />
                  </div>
                  <small>Esse nome identifica seu espaço no AxisDesign.</small>
                </motion.label>
              )}
            </AnimatePresence>

            <label>
              E-mail
              <div className="auth-input">
                <Mail size={17} />
                <input
                  aria-label="E-mail"
                  type="email"
                  autoComplete="email"
                  required
                  value={email}
                  onChange={(event) => setEmail(event.target.value)}
                  placeholder="voce@exemplo.com"
                />
              </div>
            </label>

            <label>
              Senha
              <div className="auth-input">
                <Fingerprint size={17} />
                <input
                  aria-label="Senha"
                  type={visible ? 'text' : 'password'}
                  autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                  minLength={mode === 'register' ? 10 : undefined}
                  maxLength={128}
                  required
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  placeholder={mode === 'register' ? 'Pelo menos 10 caracteres' : 'Sua senha'}
                />
                <button
                  type="button"
                  className="auth-password-toggle"
                  aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'}
                  onClick={() => setVisible(!visible)}
                >
                  {visible ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              {mode === 'register' && <small>Use 10 ou mais caracteres para proteger sua conta.</small>}
            </label>

            <AnimatePresence initial={false}>
              {error && (
                <motion.div
                  key="auth-error"
                  role="alert"
                  className="auth-error"
                  initial={{ opacity: 0, y: -4, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -4, scale: 0.98 }}
                  transition={{ duration: 0.18, ease: EASE }}
                >
                  {error}
                </motion.div>
              )}
            </AnimatePresence>

            <button className="primary auth-submit" disabled={busy}>
              {busy ? (
                <>
                  <LoaderCircle className="spin" size={17} />
                  Aguarde…
                </>
              ) : (
                <>
                  {mode === 'register' ? 'Criar minha conta' : 'Entrar'}
                  <ArrowRight size={17} />
                </>
              )}
            </button>
          </form>

          <div className="auth-trust">
            <LockKeyhole size={15} />
            <span>
              {pendingPublicImport
                ? 'Depois de entrar, sua cópia editável será aberta automaticamente.'
                : 'Seus projetos são privados e separados por conta.'}
            </span>
          </div>
          <p className="auth-terms">
            Ao continuar, você concorda em usar o AxisDesign de forma responsável. O compartilhamento de cada design fica sob seu controle.
          </p>
        </motion.div>
      </section>
    </main>
  );
}
