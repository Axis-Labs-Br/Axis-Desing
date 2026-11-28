import { useState } from 'react';
import { Check, Eye, EyeOff, LockKeyhole, Mail, PanelsTopLeft, Shapes, Type, UserRound } from 'lucide-react';
import { Logo } from './ui';
import './auth.css';

interface Props {
  onLogin: (email: string, password: string) => Promise<void>;
  onRegister: (username: string, email: string, password: string) => Promise<void>;
  pendingPublicImport?: boolean;
}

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
  return (
    <main className="auth-page">
      <section className="auth-showcase" aria-label="Conheça o AxisDesign">
        <Logo />
        <div className="auth-showcase-copy">
          <span className="auth-kicker">SEU ESPAÇO CRIATIVO</span>
          <h1>Uma ideia sua.<br />Infinitas <em>possibilidades.</em></h1>
          <p>Transforme suas ideias em designs, apresentações e documentos. Tudo no seu ritmo, em um só lugar.</p>
        </div>
        <div className="auth-art" aria-hidden="true">
          <div className="auth-art-toolbar"><span className="auth-art-dots"><i /><i /><i /></span><span>Seu próximo projeto</span><span>Salvo <Check size={13} /></span></div>
          <div className="auth-art-workspace">
            <div className="auth-art-tools"><PanelsTopLeft size={18} /><Type size={18} /><Shapes size={18} /></div>
            <div className="auth-art-poster"><span>ESTÚDIO CRIATIVO / AXIS</span><div className="auth-art-orbit"><i /><i /><i /></div><strong>Faça espaço<br />para o novo.</strong><span>IDEIAS QUE GANHAM FORMA.</span></div>
            <div className="auth-art-note"><span>PALETA DO PROJETO</span><div><i /><i /><i /><i /></div><small>Uma identidade.<br />Do seu jeito.</small></div>
          </div>
          <div className="auth-art-footer"><span>Página 1 de 1</span><span>100%</span></div>
        </div>
        <div className="auth-showcase-bottom"><span><LockKeyhole size={15} /> Seus projetos começam privados.</span><span>Feito para criar.</span></div>
      </section>
      <section className="auth-form-side">
        <div className="auth-form-wrap">
          <div className="auth-mobile-logo"><Logo /></div>
          <div className="auth-heading">
            <span className="auth-form-kicker">{mode === 'register' ? 'VAMOS COMEÇAR' : 'BOM TER VOCÊ POR AQUI'}</span>
            <h2>{mode === 'register' ? 'Crie sua conta' : 'Seu próximo design começa aqui.'}</h2>
            <p>{mode === 'register' ? 'Seu espaço criativo fica pronto em instantes.' : 'Entre na sua conta e dê vida à próxima ideia.'}</p>
          </div>
          <form className="auth-form" aria-busy={busy} onSubmit={(event) => void submit(event)}>
            {mode === 'register' && <label>Nome de usuário<div className="auth-input"><UserRound size={17} /><span>@</span><input aria-label="Nome de usuário" autoComplete="username" minLength={3} maxLength={24} required value={username} onChange={(event) => setUsername(event.target.value)} placeholder="seuusuario" /></div><small>Esse nome identifica seu espaço no AxisDesign.</small></label>}
            <label>E-mail<div className="auth-input"><Mail size={17} /><input aria-label="E-mail" type="email" autoComplete="email" required value={email} onChange={(event) => setEmail(event.target.value)} placeholder="voce@exemplo.com" /></div></label>
            <label>Senha<div className="auth-input"><LockKeyhole size={17} /><input aria-label="Senha" type={visible ? 'text' : 'password'} autoComplete={mode === 'register' ? 'new-password' : 'current-password'} minLength={mode === 'register' ? 10 : undefined} maxLength={128} required value={password} onChange={(event) => setPassword(event.target.value)} placeholder={mode === 'register' ? 'Pelo menos 10 caracteres' : 'Sua senha'} /><button type="button" aria-label={visible ? 'Ocultar senha' : 'Mostrar senha'} onClick={() => setVisible(!visible)}>{visible ? <EyeOff size={17} /> : <Eye size={17} />}</button></div>{mode === 'register' && <small>Use 10 ou mais caracteres para proteger sua conta.</small>}</label>
            {error && <div role="alert" className="auth-error">{error}</div>}
            <button type="submit" className="primary auth-submit" disabled={busy}>{busy ? 'Aguarde…' : mode === 'register' ? 'Criar minha conta' : 'Entrar'}</button>
          </form>
          <div className="auth-trust"><LockKeyhole size={15} /><span>{pendingPublicImport ? 'Depois de entrar, sua cópia editável será aberta automaticamente.' : 'Seus projetos são privados e separados por conta.'}</span></div>
          <p className="auth-account-switch">{mode === 'register' ? 'Já tem uma conta?' : 'Primeira vez no AxisDesign?'} <button type="button" disabled={busy} onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setError(''); setPassword(''); setVisible(false); }}>{mode === 'register' ? 'Entrar' : 'Criar conta'}</button></p>
          <p className="auth-terms">Seu espaço para criar, organizar e compartilhar.</p>
        </div>
      </section>
    </main>
  );
}
