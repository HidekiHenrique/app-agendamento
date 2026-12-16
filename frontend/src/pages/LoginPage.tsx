import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { BrandHeader } from '../components/BrandHeader';
import { authLayout } from '../styles/authLayout';
import { useFormSubmit } from '../utils/useFormSubmit';

/** Login único: quem é administradora é identificada pelo próprio e-mail. */
export function LoginPage({ onGoToSignup }: { onGoToSignup: () => void }) {
  const { login } = useAuth();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');

  const { saving, error, handleSubmit } = useFormSubmit({
    save: () => login(email, password),
    errorFallback: 'Erro ao entrar.',
  });

  return (
    <div style={authLayout.pageWrapper}>
      <div style={authLayout.card('380px')}>
        <BrandHeader subtitle="Agendamentos Online" />

        <form onSubmit={handleSubmit} noValidate style={{ display: 'flex', flexDirection: 'column' }}>
          <div className="input-group">
            <label className="input-label">E-mail</label>
            <input
              type="email"
              className="input-field"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="username"
              placeholder="seu@email.com"
            />
          </div>

          <div className="input-group">
            <label className="input-label">Senha</label>
            <input
              type="password"
              className="input-field"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              placeholder="Digite sua senha"
            />
          </div>

          {error && <div className="alert-error">{error}</div>}

          <button type="submit" disabled={saving} className="btn btn-primary" style={{ width: '100%', marginTop: '0.4rem' }}>
            {saving ? (
              <>
                <span className="spinner spinner-on-primary" />
                <span>Entrando...</span>
              </>
            ) : (
              'Entrar'
            )}
          </button>

          <div style={authLayout.footer}>
            <span style={authLayout.footerText}>Primeira vez aqui?</span>{' '}
            <button type="button" onClick={onGoToSignup} style={authLayout.linkButton}>
              Criar minha conta
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
