import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { FrotaMaqLogo } from '@/components/FrotaMaqLogo'
import { supabase, formatDetailedError, getAuthRedirectUrl } from '@/lib/supabase'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { SupabaseConfigAlert } from '@/components/SupabaseConfigAlert'
import { PwaInstallButton } from '@/components/PwaInstallButton'
import { validarChaveConvite } from '@/services/inviteKeys'

type AuthMode = 'login' | 'signup'

const REMEMBER_EMAIL_KEY = 'frotamaq_remember_email'
const BACKGROUND_IMAGE =
  'https://images.unsplash.com/photo-1519003722824-194d4455a60c?auto=format&fit=crop&w=1920&q=80'

export function LoginPage() {
  const { signUp, connectionError } = useAuth()
  const navigate = useNavigate()
  const [mode, setMode] = useState<AuthMode>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [nome, setNome] = useState('')
  const [chaveConvite, setChaveConvite] = useState('')
  const [remember, setRemember] = useState(false)
  const [error, setError] = useState('')
  const [success, setSuccess] = useState('')
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    try {
      const saved = localStorage.getItem(REMEMBER_EMAIL_KEY)
      if (saved) {
        setEmail(saved)
        setRemember(true)
      }
    } catch {
      /* ignore quota / private mode */
    }

    supabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (sessionError) {
        console.error('Erro no Supabase (teste login page):', sessionError)
      } else {
        console.log('[Login] Sessão atual:', data.session ? 'ativa' : 'nenhuma')
      }
    })
  }, [])

  function resetMessages() {
    setError('')
    setSuccess('')
  }

  function switchMode(next: AuthMode) {
    resetMessages()
    setMode(next)
  }

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault()
    resetMessages()
    setLoading(true)

    try {
      const { data, error: signInError } = await supabase.auth.signInWithPassword({ email, password })

      if (signInError) {
        console.error('Erro no Supabase:', signInError)
        setError(formatDetailedError(signInError))
        setLoading(false)
        return
      }

      console.log('[Supabase] Login OK:', { userId: data.user?.id, email: data.user?.email })
      try {
        if (remember) localStorage.setItem(REMEMBER_EMAIL_KEY, email.trim())
        else localStorage.removeItem(REMEMBER_EMAIL_KEY)
      } catch {
        /* ignore quota / private mode */
      }
      navigate('/')
    } catch (err) {
      console.error('Erro no Supabase:', err)
      setError(err instanceof Error ? err.message : 'Erro de conexão inesperado')
    } finally {
      setLoading(false)
    }
  }

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault()
    resetMessages()

    if (!chaveConvite.trim()) {
      setError('Informe a Chave de Acesso da Empresa.')
      return
    }

    setLoading(true)

    const { data: chaveData, error: chaveError } = await validarChaveConvite(chaveConvite.trim())
    if (chaveError || !chaveData) {
      setLoading(false)
      setError(chaveError?.message ?? 'Chave de convite inválida.')
      return
    }

    const { error: signUpError, needsConfirmation } = await signUp({
      email,
      password,
      nome,
      perfil: chaveData.perfil,
      empresa_id: chaveData.empresaId,
    })
    setLoading(false)

    if (signUpError) {
      setError(signUpError)
      return
    }

    if (needsConfirmation) {
      setSuccess('Conta criada! Verifique seu e-mail para confirmar o cadastro antes de entrar.')
      switchMode('login')
      return
    }

    navigate('/')
  }

  async function handleForgotPassword() {
    resetMessages()
    if (!email.trim()) {
      setError('Informe o e-mail cadastrado para enviar o link de recuperação.')
      return
    }

    setLoading(true)
    try {
      const { error: resetError } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: getAuthRedirectUrl('login'),
      })
      if (resetError) {
        setError(formatDetailedError(resetError))
        return
      }
      setSuccess('Se o e-mail estiver cadastrado, enviaremos um link para redefinir a senha.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Não foi possível enviar o e-mail de recuperação.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="relative flex min-h-screen items-center justify-center px-4 py-8">
      <div
        className="absolute inset-0 bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: `url(${BACKGROUND_IMAGE})` }}
      />
      <div className="absolute inset-0 bg-[#090d16]/80 backdrop-blur-[2px]" />
      <div className="absolute inset-0 bg-gradient-to-b from-[#090d16]/70 via-action/40 to-[#090d16]/90" />

      <div className="relative z-10 mx-auto w-full max-w-md">
        <div className="mb-6 flex flex-col items-center text-white">
          <FrotaMaqLogo size={64} />
          <h1 className="mt-3 text-2xl font-bold">FrotaMaq</h1>
          <p className="mt-1 text-sm text-white/80">Gestão Inteligente de Frotas & ESG</p>
        </div>

        <div className="rounded-xl border border-white/10 bg-surface/95 p-6 shadow-2xl backdrop-blur-md sm:p-8">
          <div className="mb-6 text-center">
            <h2 className="text-lg font-semibold text-fg">
              {mode === 'login' ? 'Entrar na sua conta' : 'Criar nova conta'}
            </h2>
            <p className="mt-1 text-sm text-fg-muted">
              {mode === 'login'
                ? 'Acesse o painel de gestão da frota'
                : 'Preencha os dados para se cadastrar'}
            </p>
          </div>

          <SupabaseConfigAlert connectionError={connectionError} />

          {mode === 'login' ? (
            <form onSubmit={handleLogin} className="space-y-4">
              <Input
                label="E-mail"
                type="email"
                placeholder="seu@email.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
              <Input
                label="Senha"
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={e => setPassword(e.target.value)}
                required
              />

              <div className="flex items-center justify-between">
                <label className="flex items-center gap-2 text-sm text-fg-muted">
                  <input
                    type="checkbox"
                    checked={remember}
                    onChange={e => setRemember(e.target.checked)}
                    className="rounded border-border text-action focus:ring-action"
                  />
                  Lembrar-me
                </label>
                <button
                  type="button"
                  className="text-sm text-action hover:underline disabled:opacity-50"
                  onClick={handleForgotPassword}
                  disabled={loading}
                >
                  Esqueci a senha?
                </button>
              </div>

              {error && (
                <div className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
                  <p className="font-medium">Falha no login</p>
                  <p className="mt-1 text-xs leading-relaxed">{error}</p>
                </div>
              )}
              {success && (
                <p className="rounded-lg bg-success/10 px-3 py-2 text-sm text-success">{success}</p>
              )}

              <Button type="submit" className="w-full" size="lg" loading={loading}>
                {loading ? 'Entrando...' : 'Entrar'}
              </Button>

              <PwaInstallButton variant="secondary" size="md" className="w-full" />

              <p className="text-center text-sm text-fg-muted">
                Não tem uma conta?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('signup')}
                  className="font-medium text-action hover:underline"
                >
                  Cadastre-se
                </button>
              </p>
            </form>
          ) : (
            <form onSubmit={handleSignup} className="space-y-4">
              <Input
                label="Nome"
                type="text"
                placeholder="Seu nome completo"
                value={nome}
                onChange={e => setNome(e.target.value)}
                required
              />
              <Input
                label="E-mail"
                type="email"
                placeholder="seu@email.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
              <Input
                label="Senha"
                type="password"
                placeholder="Mínimo 6 caracteres"
                value={password}
                onChange={e => setPassword(e.target.value)}
                minLength={6}
                required
              />
              <Input
                label="Chave de Acesso da Empresa"
                type="text"
                placeholder="Chave_Motorista_XXXX ou Chave_Mecanico_XXXX"
                value={chaveConvite}
                onChange={e => setChaveConvite(e.target.value)}
                required
              />
              <p className="text-xs text-fg-muted">
                Use a chave fornecida pelo gestor da sua empresa. O perfil (Motorista ou Mecânico) é definido automaticamente pela chave.
              </p>

              {error && (
                <div className="rounded-lg border border-danger/30 bg-danger/10 px-3 py-2 text-sm text-danger">
                  <p className="font-medium">Falha no cadastro</p>
                  <p className="mt-1 text-xs">{error}</p>
                </div>
              )}

              <Button type="submit" className="w-full" size="lg" loading={loading}>
                {loading ? 'Cadastrando...' : 'Criar conta'}
              </Button>

              <p className="text-center text-sm text-fg-muted">
                Já tem uma conta?{' '}
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="font-medium text-action hover:underline"
                >
                  Entrar
                </button>
              </p>
            </form>
          )}
        </div>
      </div>
    </div>
  )
}
