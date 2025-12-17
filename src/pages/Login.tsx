import { useState } from 'react'
import type { FormEvent } from 'react'
import { supabase } from '../lib/supabase'
import type { AuthMode, AuthScreenProps } from '../types'

type RegisterType = 'new_church' | 'invited' | null

// Função para validar CNPJ
function validarCNPJ(cnpj: string): boolean {
  // Remove caracteres não numéricos
  cnpj = cnpj.replace(/[^\d]/g, '')

  // Verifica se tem 14 dígitos
  if (cnpj.length !== 14) return false

  // Verifica se todos os dígitos são iguais (ex: 00000000000000)
  if (/^(\d)\1+$/.test(cnpj)) return false

  // Validação dos dígitos verificadores
  const calcDigito = (cnpj: string, tamanho: number): number => {
    let soma = 0
    let pos = tamanho - 7

    for (let i = tamanho; i >= 1; i--) {
      soma += parseInt(cnpj.charAt(tamanho - i)) * pos--
      if (pos < 2) pos = 9
    }

    const resto = soma % 11
    return resto < 2 ? 0 : 11 - resto
  }

  const tamanho = cnpj.length - 2
  const digitos = cnpj.substring(tamanho)
  
  const digito1 = calcDigito(cnpj, tamanho)
  if (digito1 !== parseInt(digitos.charAt(0))) return false

  const digito2 = calcDigito(cnpj, tamanho + 1)
  if (digito2 !== parseInt(digitos.charAt(1))) return false

  return true
}

// Função para formatar CNPJ
function formatarCNPJ(valor: string): string {
  const numeros = valor.replace(/[^\d]/g, '').slice(0, 14)
  
  if (numeros.length <= 2) return numeros
  if (numeros.length <= 5) return `${numeros.slice(0, 2)}.${numeros.slice(2)}`
  if (numeros.length <= 8) return `${numeros.slice(0, 2)}.${numeros.slice(2, 5)}.${numeros.slice(5)}`
  if (numeros.length <= 12) return `${numeros.slice(0, 2)}.${numeros.slice(2, 5)}.${numeros.slice(5, 8)}/${numeros.slice(8)}`
  return `${numeros.slice(0, 2)}.${numeros.slice(2, 5)}.${numeros.slice(5, 8)}/${numeros.slice(8, 12)}-${numeros.slice(12)}`
}

export function Login({ onAuthSuccess }: AuthScreenProps) {
  const [mode, setMode] = useState<AuthMode>('login')
  const [showForgotPassword, setShowForgotPassword] = useState(false)
  const [registerType, setRegisterType] = useState<RegisterType>(null)
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [nomeIgreja, setNomeIgreja] = useState('')
  const [cnpjIgreja, setCnpjIgreja] = useState('')
  const [nomeUsuario, setNomeUsuario] = useState('')
  const [loading, setLoading] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (event: FormEvent) => {
    event.preventDefault()
    setLoading(true)
    setMessage(null)
    setError(null)

    try {
      if (mode === 'register') {
        // Validações para criar nova igreja
        if (registerType === 'new_church') {
          if (!nomeIgreja.trim()) {
            setError('Por favor, informe o nome da igreja.')
            setLoading(false)
            return
          }
          if (!cnpjIgreja.trim()) {
            setError('Por favor, informe o CNPJ da igreja.')
            setLoading(false)
            return
          }
          if (!validarCNPJ(cnpjIgreja)) {
            setError('CNPJ inválido. Verifique os números informados.')
            setLoading(false)
            return
          }
          if (!nomeUsuario.trim()) {
            setError('Por favor, informe seu nome.')
            setLoading(false)
            return
          }
        }

        // Criar conta no Auth
        const { data: signUpData, error: signUpError } = await supabase.auth.signUp({
          email,
          password,
          options: {
            data: {
              nome: nomeUsuario || null,
            }
          }
        })

        if (signUpError) {
          let errorMessage = signUpError.message
          
          if (errorMessage.includes('User already registered')) {
            errorMessage = 'Este e-mail já está cadastrado. Tente fazer login.'
          } else if (errorMessage.includes('Password should be at least')) {
            errorMessage = 'A senha deve ter no mínimo 6 caracteres.'
          } else if (errorMessage.includes('Invalid email')) {
            errorMessage = 'E-mail inválido.'
          }
          
          setError(errorMessage)
          return
        }

        // Se está criando nova igreja
        if (registerType === 'new_church' && signUpData.user) {
          // Criar a igreja (o trigger vai popular os templates automaticamente)
          const cnpjLimpo = cnpjIgreja.replace(/[^\d]/g, '')
          const { data: igrejaData, error: igrejaError } = await supabase
            .from('igrejas')
            .insert({ nome: nomeIgreja.trim(), cnpj: cnpjLimpo })
            .select()
            .single()

          if (igrejaError) {
            console.error('Erro ao criar igreja:', igrejaError)
            setError('Erro ao criar igreja. Tente novamente.')
            return
          }

          // Criar registro do usuário como admin da igreja
          const { error: usuarioError } = await supabase
            .from('usuarios')
            .insert({
              id: signUpData.user.id,
              email: email,
              nome: nomeUsuario.trim(),
              papel: 'admin',
              funcoes: [],
              igreja_id: igrejaData.id,
            })

          if (usuarioError) {
            console.error('Erro ao criar usuário:', usuarioError)
            // Não é crítico, o usuário pode ser criado depois
          }

          setMessage('Igreja e conta criadas! Verifique seu e-mail para confirmar o cadastro.')
        } else {
          setMessage('Conta criada! Verifique seu e-mail para confirmar o cadastro.')
        }
      } else {
        const { error: signInError } = await supabase.auth.signInWithPassword({
          email,
          password,
        })

        if (signInError) {
          // Traduzir erros comuns para português
          let errorMessage = signInError.message
          
          if (errorMessage.includes('Invalid login credentials')) {
            errorMessage = 'E-mail ou senha incorretos. Verifique e tente novamente.'
          } else if (errorMessage.includes('Email not confirmed')) {
            errorMessage = 'E-mail não confirmado. Verifique sua caixa de entrada.'
          } else if (errorMessage.includes('Invalid email')) {
            errorMessage = 'E-mail inválido.'
          }
          
          setError(errorMessage)
          return
        }

        setMessage('Login realizado com sucesso!')
        onAuthSuccess()
      }
    } catch (e) {
      console.error(e)
      setError('Ocorreu um erro inesperado. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  const handleForgotPassword = async (event: FormEvent) => {
    event.preventDefault()
    
    if (!email.trim()) {
      setError('Por favor, digite seu e-mail.')
      return
    }

    setLoading(true)
    setMessage(null)
    setError(null)

    try {
      const { error } = await supabase.auth.resetPasswordForEmail(email, {
        redirectTo: `${window.location.origin}/reset-password`,
      })

      if (error) {
        setError(error.message)
        return
      }

      setMessage('E-mail de recuperação enviado! Verifique sua caixa de entrada.')
      setEmail('')
      
      // Voltar para tela de login após 3 segundos
      setTimeout(() => {
        setShowForgotPassword(false)
        setMessage(null)
      }, 3000)
    } catch (e) {
      console.error(e)
      setError('Erro ao enviar e-mail de recuperação. Tente novamente.')
    } finally {
      setLoading(false)
    }
  }

  // Tela de recuperação de senha
  if (showForgotPassword) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-900 px-4">
        <div className="w-full max-w-md bg-slate-800/80 border border-slate-700 rounded-xl p-6 shadow-lg">
          <h1 className="text-2xl font-bold text-emerald-400 text-center mb-2">
            Recuperar Senha
          </h1>
          <p className="text-sm text-slate-300 text-center mb-6">
            Digite seu e-mail para receber instruções de recuperação de senha.
          </p>

          <form onSubmit={handleForgotPassword} className="space-y-4">
            <div className="space-y-1">
              <label className="block text-sm font-medium text-slate-200" htmlFor="email">
                E-mail
              </label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full rounded-md border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-50 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                placeholder="voce@igreja.com"
              />
            </div>

            {error && (
              <p className="text-sm text-red-400 bg-red-950/40 border border-red-500/40 rounded-md px-3 py-2">
                {error}
              </p>
            )}

            {message && !error && (
              <p className="text-sm text-emerald-300 bg-emerald-950/40 border border-emerald-500/40 rounded-md px-3 py-2">
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={loading}
              className="mt-2 w-full rounded-md bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-emerald-400 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? 'Enviando...' : 'Enviar e-mail de recuperação'}
            </button>

            <button
              type="button"
              onClick={() => {
                setShowForgotPassword(false)
                setError(null)
                setMessage(null)
              }}
              className="w-full text-sm text-slate-400 hover:text-slate-200 underline"
            >
              Voltar para o login
            </button>
          </form>
        </div>
      </div>
    )
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-slate-900 px-4">
      <div className="w-full max-w-md bg-slate-800/80 border border-slate-700 rounded-xl p-6 shadow-lg">
        <h1 className="text-2xl font-bold text-emerald-400 text-center mb-2">
          LouvorApp
        </h1>
        <p className="text-sm text-slate-300 text-center mb-6">
          {mode === 'login'
            ? 'Entre para acessar seu ministério de louvor.'
            : 'Crie sua conta para começar a usar o LouvorApp.'}
        </p>

        <div className="flex mb-4 rounded-lg bg-slate-900/60 p-1 text-sm">
          <button
            type="button"
            onClick={() => setMode('login')}
            className={`flex-1 py-2 rounded-md font-medium transition-colors ${
              mode === 'login'
                ? 'bg-emerald-500 text-slate-900'
                : 'text-slate-200 hover:bg-slate-800'
            }`}
          >
            Entrar
          </button>
          <button
            type="button"
            onClick={() => setMode('register')}
            className={`flex-1 py-2 rounded-md font-medium transition-colors ${
              mode === 'register'
                ? 'bg-emerald-500 text-slate-900'
                : 'text-slate-200 hover:bg-slate-800'
            }`}
          >
            Criar conta
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Opções de tipo de registro */}
          {mode === 'register' && !registerType && (
            <div className="space-y-3">
              <p className="text-sm text-slate-300 text-center">Como deseja se cadastrar?</p>
              <button
                type="button"
                onClick={() => setRegisterType('new_church')}
                className="w-full p-4 rounded-lg border border-slate-600 bg-slate-900/50 hover:bg-slate-800 hover:border-emerald-500/50 transition-all text-left"
              >
                <span className="text-emerald-400 font-semibold">⛪ Criar nova igreja</span>
                <p className="text-xs text-slate-400 mt-1">
                  Sou líder e quero cadastrar minha igreja no sistema
                </p>
              </button>
              <button
                type="button"
                onClick={() => setRegisterType('invited')}
                className="w-full p-4 rounded-lg border border-slate-600 bg-slate-900/50 hover:bg-slate-800 hover:border-emerald-500/50 transition-all text-left"
              >
                <span className="text-emerald-400 font-semibold">✉️ Fui convidado</span>
                <p className="text-xs text-slate-400 mt-1">
                  Recebi um convite por e-mail para entrar em uma igreja
                </p>
              </button>
            </div>
          )}

          {/* Formulário de login ou registro com tipo selecionado */}
          {(mode === 'login' || registerType) && (
            <>
              {/* Campos para criar nova igreja */}
              {mode === 'register' && registerType === 'new_church' && (
                <>
                  <div className="space-y-1">
                    <label className="block text-sm font-medium text-slate-200" htmlFor="nomeIgreja">
                      Nome da Igreja
                    </label>
                    <input
                      id="nomeIgreja"
                      type="text"
                      value={nomeIgreja}
                      onChange={(e) => setNomeIgreja(e.target.value)}
                      required
                      className="w-full rounded-md border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-50 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                      placeholder="Igreja Batista Central"
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-sm font-medium text-slate-200" htmlFor="cnpjIgreja">
                      CNPJ da Igreja
                    </label>
                    <input
                      id="cnpjIgreja"
                      type="text"
                      value={cnpjIgreja}
                      onChange={(e) => setCnpjIgreja(formatarCNPJ(e.target.value))}
                      required
                      className="w-full rounded-md border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-50 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                      placeholder="00.000.000/0000-00"
                      maxLength={18}
                    />
                  </div>
                  <div className="space-y-1">
                    <label className="block text-sm font-medium text-slate-200" htmlFor="nomeUsuario">
                      Seu Nome
                    </label>
                    <input
                      id="nomeUsuario"
                      type="text"
                      value={nomeUsuario}
                      onChange={(e) => setNomeUsuario(e.target.value)}
                      required
                      className="w-full rounded-md border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-50 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                      placeholder="João Silva"
                    />
                  </div>
                </>
              )}

              <div className="space-y-1">
                <label className="block text-sm font-medium text-slate-200" htmlFor="email">
                  E-mail
                </label>
                <input
                  id="email"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  required
                  className="w-full rounded-md border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-50 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  placeholder="voce@igreja.com"
                />
              </div>

              <div className="space-y-1">
                <label className="block text-sm font-medium text-slate-200" htmlFor="password">
                  Senha
                </label>
                <input
                  id="password"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  className="w-full rounded-md border border-slate-600 bg-slate-900 px-3 py-2 text-sm text-slate-50 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500 focus:border-transparent"
                  placeholder="••••••••"
                />
              </div>

              {error && (
                <p className="text-sm text-red-400 bg-red-950/40 border border-red-500/40 rounded-md px-3 py-2">
                  {error}
                </p>
              )}

              {message && !error && (
                <p className="text-sm text-emerald-300 bg-emerald-950/40 border border-emerald-500/40 rounded-md px-3 py-2">
                  {message}
                </p>
              )}

              <button
                type="submit"
                disabled={loading}
                className="mt-2 w-full rounded-md bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-900 hover:bg-emerald-400 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {loading
                  ? 'Aguarde...'
                  : mode === 'login'
                  ? 'Entrar'
                  : registerType === 'new_church'
                  ? 'Criar Igreja e Conta'
                  : 'Criar conta'}
              </button>

              {mode === 'login' && (
                <button
                  type="button"
                  onClick={() => setShowForgotPassword(true)}
                  className="mt-2 w-full text-sm text-slate-400 hover:text-emerald-400 underline transition-colors"
                >
                  Esqueci minha senha
                </button>
              )}

              {mode === 'register' && registerType && (
                <button
                  type="button"
                  onClick={() => {
                    setRegisterType(null)
                    setNomeIgreja('')
                    setCnpjIgreja('')
                    setNomeUsuario('')
                    setError(null)
                    setMessage(null)
                  }}
                  className="w-full text-sm text-slate-400 hover:text-slate-200 underline"
                >
                  ← Voltar
                </button>
              )}
            </>
          )}
        </form>

        {mode === 'register' && registerType === 'new_church' && (
          <p className="mt-4 text-[11px] text-slate-400 text-center">
            Ao criar sua igreja, você será o administrador e poderá convidar outros membros.
          </p>
        )}

        {mode === 'register' && registerType === 'invited' && (
          <p className="mt-4 text-[11px] text-slate-400 text-center">
            Use o mesmo e-mail que recebeu o convite para ser associado à igreja.
          </p>
        )}
      </div>
    </div>
  )
}
