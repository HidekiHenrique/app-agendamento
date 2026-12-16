import { useState } from 'react';
import { useAuth } from '../contexts/AuthContext';
import { BrandHeader } from '../components/BrandHeader';
import { authLayout } from '../styles/authLayout';
import { isValidOptionalPhone, PHONE_MESSAGE } from '../utils/phone';
import { useFormSubmit } from '../utils/useFormSubmit';

const MIN_PASSWORD_LENGTH = 8;

export function SignupPage({ onGoToLogin }: { onGoToLogin: () => void }) {
  const { signup } = useAuth();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const { saving, error, handleSubmit } = useFormSubmit({
    validate: () => {
      if (password.length < MIN_PASSWORD_LENGTH) return `A senha deve ter pelo menos ${MIN_PASSWORD_LENGTH} caracteres.`;
      if (password !== confirmPassword) return 'As senhas digitadas não coincidem.';
      return isValidOptionalPhone(phone) ? null : PHONE_MESSAGE;
    },
    save: () => signup({ name, email, phone: phone || undefined, password }),
    errorFallback: 'Erro ao criar conta.',
  });

  return (
    <div style={authLayout.pageWrapper}>
      <div style={authLayout.card('400px')}>
        <BrandHeader subtitle="Cadastro de Cliente" />

        <form onSubmit={handleSubmit} noValidate>
          <div className="input-group">
            <label className="input-label">Nome Completo</label>
            <input
              type="text"
              className="input-field"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              maxLength={100}
              placeholder="Ex: Maria Oliveira"
            />
          </div>

          <div className="input-group">
            <label className="input-label">WhatsApp / Telefone</label>
            <input
              type="tel"
              className="input-field"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
              maxLength={30}
              placeholder="(11) 99999-9999"
            />
          </div>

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
              autoComplete="new-password"
              placeholder={`Mínimo ${MIN_PASSWORD_LENGTH} caracteres`}
            />
          </div>

          <div className="input-group">
            <label className="input-label">Confirmar Senha</label>
            <input
              type="password"
              className="input-field"
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              required
              autoComplete="new-password"
              placeholder="Repita sua senha"
            />
          </div>

          {error && <div className="alert-error">{error}</div>}

          <button
            type="submit"
            disabled={saving}
            className="btn btn-primary"
            style={{ width: '100%', marginTop: '0.4rem' }}
          >
            {saving ? (
              <>
                <span className="spinner spinner-on-primary" />
                <span>Criando conta...</span>
              </>
            ) : (
              'Cadastrar e Acessar'
            )}
          </button>

          <div style={authLayout.footer}>
            <span style={authLayout.footerText}>Já possui conta cadastrada?</span>{' '}
            <button type="button" onClick={onGoToLogin} style={authLayout.linkButton}>
              Fazer login
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
