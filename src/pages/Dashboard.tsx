import { useCallback, useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'
import type {
  AppUser,
  Categoria,
  MomentoCulto,
  Estilo,
} from '../types'
import { Musicas } from './Musicas'
import { AdminPanel } from './AdminPanel'
import { Escala } from './Escala'
import configIcon from './img/config.png'

type EscalaMusica = {
  id: string
  tom_escolhido: string | null
  ordem: number
  musica: {
    id: string
    nome: string
    bpm: number | null
    links: string | null
  }
}

type MinhaEscala = {
  id: string
  funcao: string
  evento: {
    id: string
    tipo: string
    data: string
    hora: string | null
  }
  escala: {
    id: string
    publicada: boolean
  }
  musicas: EscalaMusica[]
}

type EstatisticasMusicas = {
  totalMusicas: number
  musicasMaisTocadas: { nome: string; vezes: number }[]
  categoriasMaisUsadas: { nome: string; quantidade: number }[]
}

export function Dashboard({ user }: { user: AppUser }) {
  const [activeTab, setActiveTab] = useState<
    'overview' | 'categorias' | 'momentos' | 'musicas' | 'escala' | 'admin'
  >('overview')
  const [adminMenuOpen, setAdminMenuOpen] = useState(false)
  const [adminInitialSection, setAdminInitialSection] = useState<
    'categorias' | 'momentos' | 'estilos' | 'membros' | 'importar' | 'notificacoes'
  >('categorias')
  const [categorias, setCategorias] = useState<Categoria[]>([])
  const [momentos, setMomentos] = useState<MomentoCulto[]>([])
  const [estilos, setEstilos] = useState<Estilo[]>([])
  const [minhasEscalas, setMinhasEscalas] = useState<MinhaEscala[]>([])
  const [loadingEscalas, setLoadingEscalas] = useState(false)
  const [estatisticas, setEstatisticas] = useState<EstatisticasMusicas | null>(null)
  const [loadingEstatisticas, setLoadingEstatisticas] = useState(false)
  const [mesesFiltro, setMesesFiltro] = useState(6)

  const carregarCategorias = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('categorias')
        .select('id, nome')
        .eq('igreja_id', user.igrejaId)
        .order('nome', { ascending: true })

      if (error) {
        console.error('Erro ao carregar categorias:', error)
        return
      }

      setCategorias(data ?? [])
    } catch (e) {
      console.error('Erro ao carregar categorias:', e)
    }
  }, [user.igrejaId])

  const carregarMomentos = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('momentos_culto')
        .select('id, nome')
        .eq('igreja_id', user.igrejaId)
        .order('nome', { ascending: true })

      if (error) {
        console.error('Erro ao carregar momentos:', error)
        return
      }

      setMomentos(data ?? [])
    } catch (e) {
      console.error('Erro ao carregar momentos:', e)
    }
  }, [user.igrejaId])

  const carregarEstilos = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('estilos')
        .select('id, nome')
        .eq('igreja_id', user.igrejaId)
        .order('nome', { ascending: true })

      if (error) {
        console.error('Erro ao carregar estilos:', error)
        return
      }

      setEstilos(data ?? [])
    } catch (e) {
      console.error('Erro ao carregar estilos:', e)
    }
  }, [user.igrejaId])

  // Carregar estatísticas de músicas
  const carregarEstatisticas = useCallback(async (meses: number) => {
    try {
      setLoadingEstatisticas(true)

      // Data de X meses atrás
      const dataLimite = new Date()
      dataLimite.setMonth(dataLimite.getMonth() - meses)
      const dataLimiteStr = dataLimite.toISOString().split('T')[0]

      // Total de músicas cadastradas
      const { count: totalMusicas } = await supabase
        .from('musicas')
        .select('*', { count: 'exact', head: true })
        .eq('igreja_id', user.igrejaId)

      // Buscar músicas tocadas nas escalas dos últimos 12 meses
      const { data: escalasData } = await supabase
        .from('escalas')
        .select(`
          id,
          evento:evento_id (
            id,
            data,
            igreja_id
          )
        `)
        .gte('evento.data', dataLimiteStr)
        .eq('publicada', true)

      // Filtrar escalas da igreja do usuário
      const escalasDaIgreja = (escalasData ?? []).filter((row) => {
        if (!row || typeof row !== 'object') return false
        const evento = (row as { evento?: unknown }).evento
        if (!evento || typeof evento !== 'object') return false
        return (evento as { igreja_id?: unknown }).igreja_id === user.igrejaId
      })
      const escalaIds = escalasDaIgreja
        .map((row) => (row && typeof row === 'object' ? (row as { id?: unknown }).id : null))
        .filter((id): id is string => typeof id === 'string' && id.length > 0)

      // Contagem de músicas tocadas
      const musicasContagem: Record<string, { nome: string; vezes: number }> = {}
      const categoriasContagem: Record<string, { nome: string; quantidade: number }> = {}

      if (escalaIds.length > 0) {
        const { data: escalaMusicasData } = await supabase
          .from('escala_musicas')
          .select(`
            musica:musica_id (
              id,
              nome,
              categoria_principal:categoria_principal_id (
                id,
                nome
              )
            )
          `)
          .in('escala_id', escalaIds)

        // Contar músicas
        const musicasData = escalaMusicasData ?? []
        musicasData.forEach((em) => {
          if (!em || typeof em !== 'object') return
          const musica = (em as { musica?: unknown }).musica
          if (musica && typeof musica === 'object') {
            const musicaId = (musica as { id?: unknown }).id
            const musicaNome = (musica as { nome?: unknown }).nome
            if (typeof musicaId !== 'string' || typeof musicaNome !== 'string') return
            if (musicasContagem[musicaId]) {
              musicasContagem[musicaId].vezes++
            } else {
              musicasContagem[musicaId] = { nome: musicaNome, vezes: 1 }
            }

            // Contar categorias
            const categoriaPrincipal = (musica as { categoria_principal?: unknown }).categoria_principal
            if (categoriaPrincipal && typeof categoriaPrincipal === 'object') {
              const catId = (categoriaPrincipal as { id?: unknown }).id
              const catNome = (categoriaPrincipal as { nome?: unknown }).nome
              if (typeof catId !== 'string' || typeof catNome !== 'string') return
              if (categoriasContagem[catId]) {
                categoriasContagem[catId].quantidade++
              } else {
                categoriasContagem[catId] = { nome: catNome, quantidade: 1 }
              }
            }
          }
        })
      }

      // Ordenar e pegar top 5
      const musicasMaisTocadas = Object.values(musicasContagem)
        .sort((a, b) => b.vezes - a.vezes)
        .slice(0, 5)

      const categoriasMaisUsadas = Object.values(categoriasContagem)
        .sort((a, b) => b.quantidade - a.quantidade)
        .slice(0, 5)

      setEstatisticas({
        totalMusicas: totalMusicas ?? 0,
        musicasMaisTocadas,
        categoriasMaisUsadas,
      })
    } catch (e) {
      console.error('Erro ao carregar estatísticas:', e)
    } finally {
      setLoadingEstatisticas(false)
    }
  }, [user.igrejaId])

  // Carregar escalas em que o usuário está vinculado
  const carregarMinhasEscalas = useCallback(async () => {
    try {
      setLoadingEscalas(true)
      
      // Busca os escalados do usuário
      const { data, error } = await supabase
        .from('escalados')
        .select(`
          id,
          funcao,
          escala:escala_id (
            id,
            publicada,
            evento:evento_id (
              id,
              tipo,
              data,
              hora
            )
          )
        `)
        .eq('usuario_id', user.id)
        .order('id', { ascending: false })

      if (error) {
        console.error('Erro ao carregar minhas escalas:', error)
        return
      }

      // Filtra apenas escalas publicadas e eventos futuros
      const hoje = new Date().toISOString().split('T')[0]
      const escalasValidas = (data ?? []).filter((item) => {
        if (!item || typeof item !== 'object') return false
        const escala = (item as { escala?: unknown }).escala
        if (!escala || typeof escala !== 'object') return false
        const publicada = (escala as { publicada?: unknown }).publicada
        const evento = (escala as { evento?: unknown }).evento
        if (!evento || typeof evento !== 'object') return false
        const dataEvento = (evento as { data?: unknown }).data
        return publicada === true && typeof dataEvento === 'string' && dataEvento >= hoje
      })

      // Busca as músicas de cada escala
      const escalaIds = escalasValidas
        .map((item) => {
          if (!item || typeof item !== 'object') return null
          const escala = (item as { escala?: unknown }).escala
          if (!escala || typeof escala !== 'object') return null
          const id = (escala as { id?: unknown }).id
          return typeof id === 'string' ? id : null
        })
        .filter((id): id is string => typeof id === 'string' && id.length > 0)
      
      const musicasPorEscala: Record<string, EscalaMusica[]> = {}
      
      if (escalaIds.length > 0) {
        const { data: musicasData } = await supabase
          .from('escala_musicas')
          .select(`
            id,
            tom_escolhido,
            ordem,
            escala_id,
            musica:musica_id (
              id,
              nome,
              bpm,
              links
            )
          `)
          .in('escala_id', escalaIds)
          .order('ordem', { ascending: true })

        // Agrupa músicas por escala_id
        ;(musicasData ?? []).forEach((m) => {
          if (!m || typeof m !== 'object') return
          const escalaId = (m as { escala_id?: unknown }).escala_id
          if (typeof escalaId !== 'string') return
          if (!musicasPorEscala[escalaId]) {
            musicasPorEscala[escalaId] = []
          }
          const rowId = (m as { id?: unknown }).id
          const tomEscolhido = (m as { tom_escolhido?: unknown }).tom_escolhido
          const ordem = (m as { ordem?: unknown }).ordem
          const musica = (m as { musica?: unknown }).musica
          if (typeof rowId !== 'string' || typeof ordem !== 'number' || !musica || typeof musica !== 'object') return
          const musicaId = (musica as { id?: unknown }).id
          const musicaNome = (musica as { nome?: unknown }).nome
          const musicaBpm = (musica as { bpm?: unknown }).bpm
          const musicaLinks = (musica as { links?: unknown }).links
          if (typeof musicaId !== 'string' || typeof musicaNome !== 'string') return
          musicasPorEscala[escalaId].push({
            id: rowId,
            tom_escolhido: typeof tomEscolhido === 'string' || tomEscolhido === null ? (tomEscolhido as string | null) : null,
            ordem,
            musica: {
              id: musicaId,
              nome: musicaNome,
              bpm: typeof musicaBpm === 'number' || musicaBpm === null ? (musicaBpm as number | null) : null,
              links: typeof musicaLinks === 'string' || musicaLinks === null ? (musicaLinks as string | null) : null,
            },
          })
        })
      }

      // Monta o array final
      const escalasFormatadas = escalasValidas
        .map((item) => {
          const obj = item as { id?: unknown; funcao?: unknown; escala?: unknown }
          const escala = obj.escala as { id?: unknown; publicada?: unknown; evento?: unknown } | undefined
          const evento = escala?.evento as { id?: unknown; tipo?: unknown; data?: unknown; hora?: unknown } | undefined
          const escalaId = escala?.id
          if (typeof obj.id !== 'string' || typeof obj.funcao !== 'string') return null
          if (!escala || typeof escalaId !== 'string' || typeof escala.publicada !== 'boolean') return null
          if (!evento || typeof evento.id !== 'string' || typeof evento.tipo !== 'string' || typeof evento.data !== 'string') return null

          return {
            id: obj.id,
            funcao: obj.funcao,
            evento: {
              id: evento.id,
              tipo: evento.tipo,
              data: evento.data,
              hora: typeof evento.hora === 'string' || evento.hora === null ? (evento.hora as string | null) : null,
            },
            escala: {
              id: escalaId,
              publicada: escala.publicada,
            },
            musicas: musicasPorEscala[escalaId] || [],
          }
        })
        .filter((e): e is MinhaEscala => e !== null)
        .sort((a: MinhaEscala, b: MinhaEscala) => 
          a.evento.data.localeCompare(b.evento.data)
        )

      setMinhasEscalas(escalasFormatadas)
    } catch (e) {
      console.error('Erro ao carregar minhas escalas:', e)
    } finally {
      setLoadingEscalas(false)
    }
  }, [user.id])

  useEffect(() => {
    void carregarCategorias()
    void carregarMomentos()
    void carregarEstilos()
    void carregarMinhasEscalas()
    void carregarEstatisticas(mesesFiltro)
  }, [carregarCategorias, carregarEstilos, carregarEstatisticas, carregarMinhasEscalas, carregarMomentos, mesesFiltro])

  // Recarregar estatísticas quando mudar o filtro de meses
  useEffect(() => {
    void carregarEstatisticas(mesesFiltro)
  }, [carregarEstatisticas, mesesFiltro])

  const handleSignOut = async () => {
    await supabase.auth.signOut()
    window.location.reload()
  }

  return (
    <div className="min-h-screen bg-slate-900 text-slate-50">
      <header className="mb-4 flex items-center justify-between gap-4">
          <div>
            <p className="text-[10px] uppercase tracking-[0.18em] text-slate-500">Igreja</p>
            <h1 className="text-xl font-semibold tracking-tight text-emerald-400">
              {user.igrejaNome ?? 'Igreja sem nome'}
            </h1>
          </div>
          <div className="flex items-center gap-3">
            {(user.papel === 'admin' || user.papel === 'lider') && (
              <div className="relative">
                <button
                  type="button"
                  onClick={() => setAdminMenuOpen((prev) => !prev)}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-slate-600 bg-slate-900/80 text-slate-200 hover:bg-slate-800"
                  aria-label="Administração"
                  aria-haspopup="menu"
                  aria-expanded={adminMenuOpen}
                >
                  <img
                    src={configIcon}
                    alt="Administração"
                    width={20}
                    height={20}
                    className="h-5 w-5 object-contain"
                  />
                </button>

                {adminMenuOpen && (
                  <div
                    role="menu"
                    className="absolute right-0 mt-2 w-64 rounded-xl border border-slate-700/70 bg-slate-950/95 p-1 shadow-lg z-20"
                  >
                    {(
                      [
                        { key: 'categorias', label: '📁 Categorias' },
                        { key: 'momentos', label: '⏱ Momentos de culto' },
                        { key: 'estilos', label: '🎚 Estilos' },
                        { key: 'membros', label: '👥 Membros' },
                        { key: 'importar', label: '⬇️ Importar CSV' },
                        { key: 'notificacoes', label: '🔔 Notificações' },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.key}
                        type="button"
                        role="menuitem"
                        onClick={() => {
                          setAdminInitialSection(item.key)
                          setActiveTab('admin')
                          setAdminMenuOpen(false)
                        }}
                        className="w-full text-left rounded-lg px-3 py-2 text-[11px] text-slate-200 hover:bg-slate-800/60 whitespace-nowrap"
                      >
                        {item.label}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            )}
            <div className="flex items-center gap-3">
              <div className="text-right leading-tight">
                <p className="text-xs font-medium truncate max-w-[180px]">
                  {user.nome ?? user.email}
                </p>
                <p className="text-[10px] text-slate-400">Papel: {user.papel}</p>
              </div>
              <button
                onClick={handleSignOut}
                className="rounded-full border border-slate-600 px-3 py-1 text-[11px] hover:bg-slate-800"
              >
                Sair
              </button>
            </div>
          </div>
      </header>

      <div className="mb-5 flex items-center justify-between gap-3">
          <div className="flex-1 grid grid-cols-3 gap-2 rounded-2xl border border-slate-700/70 bg-slate-900/80 p-2 text-[11px]">
            <button
              className={`w-full inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 transition ${
                activeTab === 'overview'
                  ? 'bg-emerald-500 text-slate-900 shadow'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
              onClick={() => setActiveTab('overview')}
              type="button"
            >
              <span>🏠</span>
              <span>Visão geral</span>
            </button>
            <button
              className={`w-full inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 transition ${
                activeTab === 'musicas'
                  ? 'bg-emerald-500 text-slate-900 shadow'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
              onClick={() => setActiveTab('musicas')}
              type="button"
            >
              <span>🎵</span>
              <span>Músicas</span>
            </button>
            <button
              className={`w-full inline-flex items-center justify-center gap-1 whitespace-nowrap rounded-full px-3 py-1.5 transition ${
                activeTab === 'escala'
                  ? 'bg-emerald-500 text-slate-900 shadow'
                  : 'text-slate-400 hover:text-slate-100'
              }`}
              onClick={() => setActiveTab('escala')}
              type="button"
            >
              <span>📅</span>
              <span>Escala</span>
            </button>
          </div>
      </div>
        
      {activeTab === 'overview' && (
        <main className="space-y-4">
            {/* Estatísticas de Músicas */}
            <section className="w-full rounded-2xl border border-slate-700/70 bg-slate-900/80 p-4 shadow-sm">
              <div className="flex items-center justify-between gap-3 mb-3">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-800/80 text-xs">
                    📊
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-slate-100">Estatísticas</h2>
                    <p className="text-[11px] text-slate-400">Músicas mais tocadas no período selecionado</p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <label className="text-[11px] text-slate-400">Período:</label>
                  <select
                    value={mesesFiltro}
                    onChange={(e) => setMesesFiltro(Number(e.target.value))}
                    className="rounded-full border border-slate-600 bg-slate-950/80 px-3 py-1 text-[11px] text-slate-50 focus:outline-none focus:ring-1 focus:ring-emerald-500"
                  >
                    {[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => (
                      <option key={m} value={m}>
                        {m} {m === 1 ? 'mês' : 'meses'}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {loadingEstatisticas ? (
                <p className="text-sm text-slate-400">Carregando estatísticas...</p>
              ) : estatisticas && estatisticas.musicasMaisTocadas.length > 0 ? (
                <div className="space-y-2">
                  <div className="flex items-center gap-2 text-xs font-medium text-slate-300">
                    <span className="text-sm">🎵</span>
                    <span>Mais tocadas</span>
                  </div>
                  <ul className="space-y-1.5">
                    {estatisticas.musicasMaisTocadas.map((m, idx) => (
                      <li
                        key={idx}
                        className="flex items-center justify-between rounded-xl bg-slate-900/80 px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="text-slate-500 w-4">{idx + 1}.</span>
                          <span className="text-slate-100 truncate">{m.nome}</span>
                        </div>
                        <span className="ml-3 text-[11px] font-semibold text-emerald-400">
                          {m.vezes}x
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ) : (
                <p className="text-sm text-slate-400">Sem dados disponíveis.</p>
              )}
            </section>

            <section className="w-full rounded-2xl border border-slate-700/70 bg-slate-900/80 p-4 space-y-3 shadow-sm">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-800/80 text-xs">
                    📅
                  </div>
                  <div>
                    <h2 className="text-sm font-semibold text-slate-100">Minhas escalas</h2>
                    <p className="text-[11px] text-slate-400">Próximos eventos em que você está escalado</p>
                  </div>
                </div>
                <span className="rounded-full bg-slate-800/80 px-3 py-1 text-[11px] text-slate-300">
                  {minhasEscalas.length} {minhasEscalas.length === 1 ? 'evento' : 'eventos'}
                </span>
              </div>

              {loadingEscalas ? (
                <p className="text-sm text-slate-400">Carregando escalas...</p>
              ) : minhasEscalas.length === 0 ? (
                <div className="text-center py-6">
                  <p className="text-slate-400 text-sm">Você não está escalado em nenhum evento próximo.</p>
                  <p className="text-slate-500 text-xs mt-1">Quando for escalado, seus compromissos aparecerão aqui.</p>
                </div>
              ) : (
                <div className="space-y-3">
                  {minhasEscalas.map((item) => {
                    const dataEvento = new Date(item.evento.data + 'T00:00:00')
                    const dataFormatada = dataEvento.toLocaleDateString('pt-BR', {
                      weekday: 'long',
                      day: '2-digit',
                      month: 'long',
                    })

                    return (
                      <div
                        key={item.id}
                        className="rounded-2xl bg-slate-900/80 border border-slate-700/70 px-3 py-3 space-y-2"
                      >
                        {/* Cabeçalho do evento */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-slate-100 flex items-center gap-1">
                              <span>{item.evento.tipo === 'culto' ? '⛪' : '🎵'}</span>
                              <span>{item.evento.tipo === 'culto' ? 'Culto' : 'Ensaio'}</span>
                            </p>
                            <p className="text-xs text-slate-400 capitalize">
                              {dataFormatada}
                              {item.evento.hora && (
                                <>
                                  {' '}
                                  • <span className="text-slate-500">{item.evento.hora}</span>
                                </>
                              )}
                            </p>
                          </div>
                          <span className="inline-flex items-center rounded-full bg-emerald-600/20 px-2.5 py-1 text-[10px] font-medium text-emerald-300">
                            {item.funcao}
                          </span>
                        </div>

                        {/* Lista de músicas */}
                        {item.musicas.length > 0 && (
                          <div className="mt-2 border-t border-slate-700/70 pt-2">
                            <p className="text-[10px] text-slate-500 uppercase tracking-wide mb-1.5">🎶 Repertório</p>
                            <div className="space-y-1.5">
                              {item.musicas.map((em, idx) => (
                                <div
                                  key={em.id}
                                  className="flex items-center justify-between rounded-xl bg-slate-950/70 px-2 py-1.5 text-xs"
                                >
                                  <div className="flex items-center gap-2 min-w-0 flex-1">
                                    <span className="text-slate-500 w-4">{idx + 1}.</span>
                                    <span className="text-slate-200 truncate">{em.musica.nome}</span>
                                    {em.tom_escolhido && (
                                      <span className="text-amber-400 font-medium shrink-0 ml-1.5">
                                        {em.tom_escolhido}
                                      </span>
                                    )}
                                  </div>
                                  <div className="flex items-center gap-2 text-slate-500 shrink-0 ml-2">
                                    {em.musica.bpm && (
                                      <span className="text-[10px]">♩ {em.musica.bpm}</span>
                                    )}
                                    {em.musica.links && (
                                      <a
                                        href={em.musica.links}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="text-blue-400 hover:text-blue-300"
                                        title="Abrir link"
                                      >
                                        🔗
                                      </a>
                                    )}
                                  </div>
                                </div>
                              ))}
                            </div>
                          </div>
                        )}
                      </div>
                    )
                  })}
                </div>
              )}
            </section>
        </main>
      )}

      {activeTab === 'admin' && (
        <AdminPanel
          user={user}
          categorias={categorias}
          momentos={momentos}
          estilos={estilos}
          initialSection={adminInitialSection}
          onCategoriasChange={carregarCategorias}
          onMomentosChange={carregarMomentos}
          onEstilosChange={carregarEstilos}
        />
      )}

      {activeTab === 'escala' && <Escala user={user} />}

      {activeTab === 'musicas' && (
        <Musicas
          user={user}
          categorias={categorias}
          momentos={momentos}
          estilos={estilos}
        />
      )}
    </div>
  )
}
