import { useCallback, useEffect, useState } from 'react'
import type { FormEvent } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '../lib/supabase'
import type { AppUser, Musica, Categoria, MomentoCulto, Estilo } from '../types'

interface MusicasProps {
  user: AppUser
  categorias: Categoria[]
  momentos: MomentoCulto[]
  estilos: Estilo[]
}

export function Musicas({
  user,
  categorias,
  momentos,
  estilos,
}: MusicasProps) {
  // Estados de músicas
  const [musicas, setMusicas] = useState<Musica[]>([])
  const [novaMusicaNome, setNovaMusicaNome] = useState('')
  const [novaMusicaBpm, setNovaMusicaBpm] = useState('')
  const [novaMusicaPossuiVs, setNovaMusicaPossuiVs] = useState(false)
  const [novaMusicaTons, setNovaMusicaTons] = useState<string[]>([])
  const [novaMusicaLink, setNovaMusicaLink] = useState('')
  const [novaMusicaCategoriaId, setNovaMusicaCategoriaId] = useState('')
  const [novaMusicaMomentoId, setNovaMusicaMomentoId] = useState('')
  const [novaMusicaEstiloId, setNovaMusicaEstiloId] = useState('')
  const [savingMusica, setSavingMusica] = useState(false)
  const [musicaError, setMusicaError] = useState<string | null>(null)

  const [modalRoot, setModalRoot] = useState<HTMLElement | null>(null)
  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false)
  const [confirmDialogTitle, setConfirmDialogTitle] = useState('')
  const [confirmDialogMessage, setConfirmDialogMessage] = useState('')
  const [confirmDialogActionLabel, setConfirmDialogActionLabel] = useState('Confirmar')
  const [confirmDialogOnConfirm, setConfirmDialogOnConfirm] = useState<null | (() => Promise<void>)>(
    null,
  )
  const [confirmDialogLoading, setConfirmDialogLoading] = useState(false)
  
  // Estados de edição
  const [musicaEditandoId, setMusicaEditandoId] = useState<string | null>(null)
  const [musicaEditandoNome, setMusicaEditandoNome] = useState('')
  const [musicaEditandoBpm, setMusicaEditandoBpm] = useState('')
  const [musicaEditandoTons, setMusicaEditandoTons] = useState<string[]>([])
  const [musicaEditandoCategoriaId, setMusicaEditandoCategoriaId] = useState('')
  const [musicaEditandoMomentoId, setMusicaEditandoMomentoId] = useState('')
  const [musicaEditandoEstiloId, setMusicaEditandoEstiloId] = useState('')
  const [musicaEditandoPossuiVs, setMusicaEditandoPossuiVs] = useState(false)
  const [musicaEditandoLink, setMusicaEditandoLink] = useState('')
  
  // Estados de filtros, busca, ordenação e paginação
  const [filtroCategoriaId, setFiltroCategoriaId] = useState('')
  const [filtroMomentoId, setFiltroMomentoId] = useState('')
  const [filtroEstiloId, setFiltroEstiloId] = useState('')
  const [filtroTons, setFiltroTons] = useState<string[]>([])
  const [buscaTexto, setBuscaTexto] = useState('')
  const [ordenacao, setOrdenacao] = useState<'nome' | 'bpm' | 'categoria'>('nome')
  const [ordenacaoDir, setOrdenacaoDir] = useState<'asc' | 'desc'>('asc')
  const [paginaAtual, setPaginaAtual] = useState(1)
  const musicasPorPagina = 5
  
  // CSV import será implementado no AdminPanel

  // Carregar músicas
  const carregarMusicas = useCallback(async () => {
    try {
      setMusicaError(null)
      const { data, error } = await supabase
        .from('musicas')
        .select(
          `id, nome, bpm, possui_vs, links, tons,
           categoria_principal:categoria_principal_id ( id, nome ),
           momento:momento_culto_id ( id, nome ),
           estilo:estilo_id ( id, nome )`,
        )
        .eq('igreja_id', user.igrejaId)
        .order('nome', { ascending: true })

      if (error) {
        setMusicaError(error.message)
        return
      }

      setMusicas((data as unknown as Musica[]) ?? [])
    } catch (e) {
      console.error(e)
      setMusicaError('Erro ao carregar músicas.')
    }
  }, [user.igrejaId])

  useEffect(() => {
    void carregarMusicas()
  }, [carregarMusicas])

  useEffect(() => {
    const existing = document.getElementById('louvorapp-modal-root')
    const el = existing ?? document.createElement('div')
    el.id = 'louvorapp-modal-root'
    if (!existing) {
      document.body.appendChild(el)
    } else if (el.parentElement !== document.body) {
      document.body.appendChild(el)
    }
    el.style.position = 'relative'
    el.style.zIndex = '2147483647'
    setModalRoot(el)
  }, [])

  const abrirConfirmacao = (opts: {
    title: string
    message: string
    actionLabel?: string
    onConfirm: () => Promise<void>
  }) => {
    setConfirmDialogTitle(opts.title)
    setConfirmDialogMessage(opts.message)
    setConfirmDialogActionLabel(opts.actionLabel ?? 'Confirmar')
    setConfirmDialogOnConfirm(() => opts.onConfirm)
    setConfirmDialogOpen(true)
  }

  // CRUD de músicas
  const handleCreateMusica = async (event: FormEvent) => {
    event.preventDefault()
    if (!novaMusicaNome.trim()) return

    setSavingMusica(true)
    setMusicaError(null)

    try {
      const bpmValue = novaMusicaBpm.trim() ? Number(novaMusicaBpm.trim()) : null
      const tonsSelecionados = novaMusicaTons

      const { error } = await supabase.from('musicas').insert({
        nome: novaMusicaNome.trim(),
        igreja_id: user.igrejaId,
        bpm: Number.isNaN(bpmValue) ? null : bpmValue,
        possui_vs: novaMusicaPossuiVs,
        tons: tonsSelecionados.length > 0 ? tonsSelecionados : null,
        links: novaMusicaLink || null,
        categoria_principal_id: novaMusicaCategoriaId || null,
        momento_culto_id: novaMusicaMomentoId || null,
        estilo_id: novaMusicaEstiloId || null,
      })

      if (error) {
        setMusicaError(error.message)
        return
      }

      setNovaMusicaNome('')
      setNovaMusicaBpm('')
      setNovaMusicaPossuiVs(false)
      setNovaMusicaTons([])
      setNovaMusicaLink('')
      setNovaMusicaCategoriaId('')
      setNovaMusicaMomentoId('')
      setNovaMusicaEstiloId('')
      await carregarMusicas()
    } catch (e) {
      console.error(e)
      setMusicaError('Erro ao salvar música.')
    } finally {
      setSavingMusica(false)
    }
  }

  const iniciarEdicaoMusica = (musica: Musica) => {
    setMusicaError(null)
    setMusicaEditandoId(musica.id)
    setMusicaEditandoNome(musica.nome)
    setMusicaEditandoBpm(musica.bpm != null ? String(musica.bpm) : '')
    setMusicaEditandoTons(musica.tons ?? [])
    setMusicaEditandoCategoriaId(musica.categoria_principal?.id ?? '')
    setMusicaEditandoMomentoId(musica.momento?.id ?? '')
    setMusicaEditandoEstiloId(musica.estilo?.id ?? '')
    setMusicaEditandoPossuiVs(Boolean(musica.possui_vs))
    setMusicaEditandoLink(musica.links ?? '')
  }

  const cancelarEdicaoMusica = () => {
    setMusicaEditandoId(null)
    setMusicaEditandoNome('')
    setMusicaEditandoBpm('')
    setMusicaEditandoTons([])
    setMusicaEditandoCategoriaId('')
    setMusicaEditandoMomentoId('')
    setMusicaEditandoEstiloId('')
    setMusicaEditandoPossuiVs(false)
    setMusicaEditandoLink('')
  }

  const salvarEdicaoMusica = async (event: FormEvent) => {
    event.preventDefault()
    if (!musicaEditandoId || !musicaEditandoNome.trim()) return

    setSavingMusica(true)
    setMusicaError(null)

    try {
      const bpmValue = musicaEditandoBpm.trim() ? Number(musicaEditandoBpm.trim()) : null

      const { error } = await supabase
        .from('musicas')
        .update({
          nome: musicaEditandoNome.trim(),
          bpm: Number.isNaN(bpmValue) ? null : bpmValue,
          possui_vs: musicaEditandoPossuiVs,
          tons: musicaEditandoTons.length > 0 ? musicaEditandoTons : null,
          links: musicaEditandoLink || null,
          categoria_principal_id: musicaEditandoCategoriaId || null,
          momento_culto_id: musicaEditandoMomentoId || null,
          estilo_id: musicaEditandoEstiloId || null,
        })
        .eq('id', musicaEditandoId)

      if (error) {
        setMusicaError(error.message)
        return
      }

      cancelarEdicaoMusica()
      await carregarMusicas()
    } catch (e) {
      console.error(e)
      setMusicaError('Erro ao atualizar música.')
    } finally {
      setSavingMusica(false)
    }
  }

  const excluirMusica = (id: string) => {
    abrirConfirmacao({
      title: 'Excluir música',
      message: 'Tem certeza que deseja excluir esta música?',
      actionLabel: 'Excluir',
      onConfirm: async () => {
        setSavingMusica(true)
        setMusicaError(null)

        try {
          console.log('Excluindo música ID:', id)

          const { error, status } = await supabase.from('musicas').delete().eq('id', id)

          console.log('Resultado da exclusão - Status:', status, 'Error:', error)

          if (error) {
            console.error('Erro ao excluir música:', error)
            setMusicaError(`Erro ao excluir música: ${error.message}`)
            return
          }

          if (musicaEditandoId === id) {
            cancelarEdicaoMusica()
          }

          setMusicas((prev) => prev.filter((m) => m.id !== id))
          console.log('Música removida da lista, recarregando...')
          await carregarMusicas()
          console.log('Lista recarregada com sucesso')
        } catch (e) {
          console.error('Exceção ao excluir música:', e)
          setMusicaError('Erro ao excluir música.')
        } finally {
          setSavingMusica(false)
        }
      },
    })
  }

  // Filtros, busca e ordenação
  const musicasFiltradas = musicas
    .filter((m) => {
      // Busca por texto no nome
      if (buscaTexto.trim()) {
        const termoBusca = buscaTexto.toLowerCase().trim()
        if (!m.nome.toLowerCase().includes(termoBusca)) {
          return false
        }
      }

      if (filtroCategoriaId && m.categoria_principal?.id !== filtroCategoriaId) {
        return false
      }

      if (filtroMomentoId && m.momento?.id !== filtroMomentoId) {
        return false
      }

      if (filtroEstiloId && m.estilo?.id !== filtroEstiloId) {
        return false
      }

      if (filtroTons.length > 0) {
        const tonsDaMusica = m.tons ?? []

        if (tonsDaMusica.length === 0) {
          return false
        }

        const tonsDaMusicaNormalizados = tonsDaMusica.map((t) => t.trim().toUpperCase())
        
        const temAlgumTomSelecionado = filtroTons.some((tomFiltro) => 
          tonsDaMusicaNormalizados.includes(tomFiltro.toUpperCase())
        )

        if (!temAlgumTomSelecionado) {
          return false
        }
      }

      return true
    })
    .sort((a, b) => {
      let comparacao = 0
      
      if (ordenacao === 'nome') {
        comparacao = a.nome.localeCompare(b.nome, 'pt-BR')
      } else if (ordenacao === 'bpm') {
        const bpmA = a.bpm ?? 0
        const bpmB = b.bpm ?? 0
        comparacao = bpmA - bpmB
      } else if (ordenacao === 'categoria') {
        const catA = a.categoria_principal?.nome ?? ''
        const catB = b.categoria_principal?.nome ?? ''
        comparacao = catA.localeCompare(catB, 'pt-BR')
      }
      
      return ordenacaoDir === 'asc' ? comparacao : -comparacao
    })

  const totalPaginas = Math.ceil(musicasFiltradas.length / musicasPorPagina)
  const indiceInicio = (paginaAtual - 1) * musicasPorPagina
  const indiceFim = indiceInicio + musicasPorPagina
  const musicasPaginadas = musicasFiltradas.slice(indiceInicio, indiceFim)

  useEffect(() => {
    setPaginaAtual(1)
  }, [filtroCategoriaId, filtroMomentoId, filtroEstiloId, filtroTons, buscaTexto, ordenacao, ordenacaoDir])

  return (
    <main className="space-y-4">
      <section className="w-full rounded-2xl bg-slate-900/50 p-4 space-y-3 shadow-sm">
        <div className="flex items-center justify-between gap-3 mb-1">
          <div className="flex items-center gap-2">
            <div className="flex h-7 w-7 items-center justify-center rounded-full bg-slate-800/80 text-xs">
              🎵
            </div>
            <div>
              <h2 className="text-sm font-semibold text-slate-100">Músicas</h2>
              <p className="text-[11px] text-slate-400">Busque, filtre e organize o repertório da igreja</p>
            </div>
          </div>
          {/* ... (rest of the code remains the same) */}
        </div>

        {/* Busca e Ordenação */}
        <div className="flex flex-wrap gap-3 items-end">
          <div className="flex-1 min-w-[200px]">
            <label className="block text-[10px] mb-1 text-slate-400">Buscar música</label>
            <div className="flex items-center gap-2 rounded-2xl bg-slate-900/80 px-3 py-2 border border-slate-700/60">
              <span className="text-slate-500 text-sm">🔍</span>
              <input
                type="text"
                value={buscaTexto}
                onChange={(e) => setBuscaTexto(e.target.value)}
                placeholder="Digite o nome da música..."
                className="w-full bg-transparent text-sm text-slate-50 placeholder:text-slate-500 outline-none"
              />
            </div>
          </div>
          <div>
            <label className="block text-[10px] mb-1 text-slate-400">Ordenar por</label>
            <select
              value={ordenacao}
              onChange={(e) => setOrdenacao(e.target.value as 'nome' | 'bpm' | 'categoria')}
              className="rounded-xl border border-slate-600 bg-slate-900 px-2.5 py-2 text-xs text-slate-50 focus:outline-none focus:ring-1 focus:ring-emerald-500"
            >
              <option value="nome">Nome</option>
              <option value="bpm">BPM</option>
              <option value="categoria">Categoria</option>
            </select>
          </div>
          <div>
            <label className="block text-[10px] mb-1 text-slate-400">Direção</label>
            <button
              type="button"
              onClick={() => setOrdenacaoDir(prev => prev === 'asc' ? 'desc' : 'asc')}
              className="inline-flex items-center justify-between gap-1 rounded-full border border-slate-600 bg-slate-900 px-3 py-1.5 text-[11px] text-slate-50 hover:bg-slate-800"
            >
              <span>{ordenacaoDir === 'asc' ? 'A → Z' : 'Z → A'}</span>
              <span>{ordenacaoDir === 'asc' ? '↑' : '↓'}</span>
            </button>
          </div>
        </div>

        {/* Filtros */}
        <div className="mt-1 mb-2 flex flex-wrap gap-3 text-[11px] items-end">
          <div>
            <label className="block text-[10px] mb-1">Categoria</label>
            <select
              value={filtroCategoriaId}
              onChange={(e) => setFiltroCategoriaId(e.target.value)}
              className="rounded-md border border-slate-600 bg-slate-900 px-2 py-1 text-xs text-slate-50 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-transparent"
            >
              <option value="">Todas</option>
              {categorias.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.nome}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] mb-1">Momento</label>
            <select
              value={filtroMomentoId}
              onChange={(e) => setFiltroMomentoId(e.target.value)}
              className="rounded-md border border-slate-600 bg-slate-900 px-2 py-1 text-xs text-slate-50 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-transparent"
            >
              <option value="">Todos</option>
              {momentos.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nome}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-[10px] mb-1">Estilo</label>
            <select
              value={filtroEstiloId}
              onChange={(e) => setFiltroEstiloId(e.target.value)}
              className="rounded-md border border-slate-600 bg-slate-900 px-2 py-1 text-xs text-slate-50 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-transparent"
            >
              <option value="">Todos</option>
              {estilos.map((est) => (
                <option key={est.id} value={est.id}>
                  {est.nome}
                </option>
              ))}
            </select>
          </div>

          <div className="flex-1 min-w-[200px]">
            <span className="block text-[10px] mb-1 text-slate-400">Tons</span>
            <div className="grid grid-cols-6 gap-1.5">
              {['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'].map((tom) => {
                const ativo = filtroTons.includes(tom)
                return (
                  <button
                    key={tom}
                    type="button"
                    onClick={() => {
                      setFiltroTons((prev) =>
                        prev.includes(tom)
                          ? []
                          : [tom],
                      )
                    }}
                    className={`flex items-center justify-center rounded-full border px-2 py-1 text-[11px] font-medium transition ${
                      ativo
                        ? 'bg-emerald-500 text-slate-900 border-emerald-400'
                        : 'bg-slate-900/80 text-slate-200 border-slate-600 hover:bg-slate-800'
                    }`}
                  >
                    {tom}
                  </button>
                )
              })}
            </div>
          </div>

          {(filtroCategoriaId || filtroMomentoId || filtroEstiloId || filtroTons.length > 0 || buscaTexto) && (
            <button
              type="button"
              onClick={() => {
                setFiltroCategoriaId('')
                setFiltroMomentoId('')
                setFiltroEstiloId('')
                setFiltroTons([])
                setBuscaTexto('')
              }}
              className="px-2 py-1 rounded-md border border-slate-600 text-slate-200 hover:bg-slate-800"
            >
              Limpar filtros
            </button>
          )}
        </div>

        {musicaError && (
          <p className="mb-2 text-xs text-red-300 bg-red-950/40 border border-red-500/40 rounded-md px-3 py-2">
            {musicaError}
          </p>
        )}
        {musicasFiltradas.length === 0 ? (
          <p className="text-sm text-slate-300">Nenhuma música encontrada com os filtros atuais.</p>
        ) : (
          <>
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span>
                Mostrando {indiceInicio + 1} a {Math.min(indiceFim, musicasFiltradas.length)} de {musicasFiltradas.length} música{musicasFiltradas.length !== 1 ? 's' : ''}
              </span>
              {totalPaginas > 1 && (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setPaginaAtual(prev => Math.max(1, prev - 1))}
                    disabled={paginaAtual === 1}
                    className="px-2 py-1 rounded border border-slate-600 text-[10px] hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    ← Anterior
                  </button>
                  <span className="text-[10px]">
                    Página {paginaAtual} de {totalPaginas}
                  </span>
                  <button
                    type="button"
                    onClick={() => setPaginaAtual(prev => Math.min(totalPaginas, prev + 1))}
                    disabled={paginaAtual === totalPaginas}
                    className="px-2 py-1 rounded border border-slate-600 text-[10px] hover:bg-slate-800 disabled:opacity-40 disabled:cursor-not-allowed"
                  >
                    Próxima →
                  </button>
                </div>
              )}
            </div>
            <ul className="space-y-3 list-none text-sm text-slate-200">
              {musicasPaginadas.map((m) => {
                return (
                  <li key={m.id}>
                    <article className="rounded-2xl bg-slate-900/80 px-3 py-3 space-y-2 shadow-sm mb-1">
                      {musicaEditandoId === m.id ? (
                        <form onSubmit={salvarEdicaoMusica} className="space-y-2 text-xs">
                          <div className="flex items-center justify-between gap-2">
                            <input
                              type="text"
                              value={musicaEditandoNome}
                              onChange={(e) => setMusicaEditandoNome(e.target.value)}
                              className="flex-1 rounded-md border border-slate-600 bg-slate-900 px-2 py-1 text-xs text-slate-50 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-transparent"
                            />
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[10px] mb-1">BPM</label>
                              <input
                                type="number"
                                value={musicaEditandoBpm}
                                onChange={(e) => setMusicaEditandoBpm(e.target.value)}
                                className="w-full rounded-md border border-slate-600 bg-slate-900 px-2 py-1 text-xs text-slate-50 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-transparent"
                              />
                            </div>
                            <div>
                              <span className="block text-[10px] mb-1">Tons</span>
                              <div className="flex flex-wrap gap-1">
                                {['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'].map(
                                  (tom) => {
                                    const checked = musicaEditandoTons.includes(tom)
                                    return (
                                      <label
                                        key={tom}
                                        className="flex items-center gap-1 text-[10px] text-slate-200"
                                      >
                                        <input
                                          type="checkbox"
                                          checked={checked}
                                          onChange={(e) => {
                                            const marcado = e.target.checked
                                            setMusicaEditandoTons((prev) => {
                                              if (marcado) {
                                                return prev.includes(tom) ? prev : [...prev, tom]
                                              }
                                              return prev.filter((t) => t !== tom)
                                            })
                                          }}
                                          className="h-3 w-3 rounded border-slate-600 bg-slate-900 text-emerald-500 focus:ring-emerald-500"
                                        />
                                        <span>{tom}</span>
                                      </label>
                                    )
                                  },
                                )}
                              </div>
                            </div>
                          </div>

                          <div className="grid grid-cols-2 gap-2">
                            <div>
                              <label className="block text-[10px] mb-1">Categoria</label>
                              <select
                                value={musicaEditandoCategoriaId}
                                onChange={(e) => setMusicaEditandoCategoriaId(e.target.value)}
                                className="w-full rounded-md border border-slate-600 bg-slate-900 px-2 py-1 text-xs text-slate-50 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-transparent"
                              >
                                <option value="">--</option>
                                {categorias.map((cat) => (
                                  <option key={cat.id} value={cat.id}>
                                    {cat.nome}
                                  </option>
                                ))}
                              </select>
                            </div>
                            <div>
                              <label className="block text-[10px] mb-1">Momento</label>
                              <select
                                value={musicaEditandoMomentoId}
                                onChange={(e) => setMusicaEditandoMomentoId(e.target.value)}
                                className="w-full rounded-md border border-slate-600 bg-slate-900 px-2 py-1 text-xs text-slate-50 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-transparent"
                              >
                                <option value="">--</option>
                                {momentos.map((mom) => (
                                  <option key={mom.id} value={mom.id}>
                                    {mom.nome}
                                  </option>
                                ))}
                              </select>
                            </div>
                          </div>

                          <div>
                            <label className="block text-[10px] mb-1">Estilo</label>
                            <select
                              value={musicaEditandoEstiloId}
                              onChange={(e) => setMusicaEditandoEstiloId(e.target.value)}
                              className="w-full rounded-md border border-slate-600 bg-slate-900 px-2 py-1 text-xs text-slate-50 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-transparent"
                            >
                              <option value="">--</option>
                              {estilos.map((est) => (
                                <option key={est.id} value={est.id}>
                                  {est.nome}
                                </option>
                              ))}
                            </select>
                          </div>

                          <label className="flex items-center gap-2 text-[10px]">
                            <input
                              type="checkbox"
                              checked={musicaEditandoPossuiVs}
                              onChange={(e) => setMusicaEditandoPossuiVs(e.target.checked)}
                              className="h-3 w-3 rounded border-slate-600 bg-slate-900 text-emerald-500 focus:ring-emerald-500"
                            />
                            Possui VS
                          </label>

                          <div>
                            <label className="block text-[10px] mb-1">Link da música</label>
                            <input
                              type="url"
                              value={musicaEditandoLink}
                              onChange={(e) => setMusicaEditandoLink(e.target.value)}
                              className="w-full rounded-md border border-slate-600 bg-slate-900 px-2 py-1 text-xs text-slate-50 placeholder:text-slate-400 focus:outline-none focus:ring-1 focus:ring-emerald-500 focus:border-transparent"
                              placeholder="https://www.youtube.com/..."
                            />
                          </div>

                          <div className="flex justify-end gap-2 mt-1">
                            <button
                              type="button"
                              onClick={cancelarEdicaoMusica}
                              className="px-2 py-1 rounded-md border border-slate-600 text-[10px] text-slate-200 hover:bg-slate-800"
                            >
                              Cancelar
                            </button>
                            <button
                              type="submit"
                              disabled={savingMusica}
                              className="px-2 py-1 rounded-md bg-emerald-500 text-[10px] font-semibold text-slate-900 hover:bg-emerald-400 disabled:opacity-60 disabled:cursor-not-allowed"
                            >
                              {savingMusica ? 'Salvando...' : 'Salvar'}
                            </button>
                          </div>
                        </form>
                      ) : (
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex-1 min-w-0 space-y-1">
                            {/* Título (nome) */}
                            <p className="text-[13px] font-semibold text-slate-100 truncate">{m.nome}</p>

                            {/* Linha de chips: Categoria / Momento / Estilo */}
                            <div className="flex flex-wrap items-center gap-1">
                              {m.categoria_principal?.nome && (
                                <span className="rounded-full bg-slate-800/80 px-2 py-0.5 text-[10px] text-slate-300">
                                  🎯 {m.categoria_principal.nome}
                                </span>
                              )}
                              {m.momento?.nome && (
                                <span className="rounded-full bg-slate-800/80 px-2 py-0.5 text-[10px] text-slate-300">
                                  ⏱ {m.momento.nome}
                                </span>
                              )}
                              {m.estilo?.nome && (
                                <span className="rounded-full bg-slate-800/80 px-2 py-0.5 text-[10px] text-slate-300">
                                  🎚 {m.estilo.nome}
                                </span>
                              )}
                            </div>

                            {/* Linha de detalhes: Tons, BPM, VS, Link */}
                            <div className="border-t border-slate-800/60 pt-2 mt-2 flex flex-wrap gap-x-4 gap-y-1 text-[11px] text-slate-300">
                              {m.tons && m.tons.length > 0 && (
                                <span>
                                  🎵 Tons:{' '}
                                  <span className="text-slate-100">{m.tons.join(', ')}</span>
                                </span>
                              )}
                              {m.bpm != null && (
                                <span>
                                  ♩ <span className="text-slate-100">{m.bpm}</span> BPM
                                </span>
                              )}
                              {m.possui_vs && <span>🎤 Possui VS</span>}
                              {m.links && (
                                <button
                                  type="button"
                                  onClick={() => window.open(m.links as string, '_blank', 'noopener,noreferrer')}
                                  className="inline-flex items-center gap-1 text-[11px] text-sky-400 hover:text-sky-300 underline underline-offset-2"
                                >
                                  <span>🔗</span>
                                  <span>Abrir link</span>
                                </button>
                              )}
                            </div>
                          </div>

                          {(user.papel === 'admin' || user.papel === 'lider') && (
                            <div className="mt-2 flex gap-2 text-[10px]">
                              <button
                                type="button"
                                onClick={() => iniciarEdicaoMusica(m)}
                                className="inline-flex items-center justify-center rounded-full border border-slate-600 px-3 py-1 text-slate-200 hover:bg-slate-800/60"
                              >
                                Editar
                              </button>
                              {user.papel === 'admin' && (
                                <button
                                  type="button"
                                  onClick={() => excluirMusica(m.id)}
                                  disabled={savingMusica}
                                  className="inline-flex items-center justify-center rounded-full border border-red-500/60 px-3 py-1 text-red-300 hover:bg-red-500/10 disabled:opacity-50 disabled:cursor-not-allowed"
                                >
                                  {savingMusica ? 'Excluindo...' : 'Excluir'}
                                </button>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </article>
                  </li>
                )
              })}
            </ul>
          </>
        )}
      </section>

      {(user.papel === 'admin' || user.papel === 'lider') && (
        <section className="rounded-2xl bg-slate-900/80 p-4 text-sm shadow-sm mt-5">
          <form onSubmit={handleCreateMusica} className="space-y-4">
            {/* Título */}
            <div className="space-y-1">
              <h2 className="text-base font-semibold text-slate-50">Nova música</h2>
              <p className="text-xs text-slate-400">Cadastre uma nova música no repertório da igreja.</p>
            </div>

            {/* Nome */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-300">Nome</label>
              <input
                type="text"
                required
                className="w-full rounded-xl bg-slate-900/80 border border-slate-700/70 px-3 py-2.5 text-sm text-slate-50 placeholder:text-slate-500 outline-none focus:ring-1 focus:ring-emerald-500"
                placeholder="Ex: Grande é o Senhor"
                value={novaMusicaNome}
                onChange={(e) => setNovaMusicaNome(e.target.value)}
              />
            </div>

            {/* BPM + Tons */}
            <div className="grid grid-cols-[minmax(0,0.9fr)_minmax(0,2fr)] gap-3">
              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-300">BPM</label>
                <input
                  type="number"
                  min={40}
                  max={260}
                  className="w-full rounded-xl bg-slate-900/80 border border-slate-700/70 px-3 py-2 text-sm text-slate-50 placeholder:text-slate-500 outline-none focus:ring-1 focus:ring-emerald-500"
                  placeholder="Ex: 138"
                  value={novaMusicaBpm}
                  onChange={(e) => setNovaMusicaBpm(e.target.value)}
                />
              </div>

              <div className="space-y-1">
                <label className="text-xs font-medium text-slate-300">Tons</label>
                <div className="grid grid-cols-6 gap-1.5">
                  {['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'].map((tom) => {
                    const checked = novaMusicaTons.includes(tom)
                    const id = `nova-musica-tom-${tom.replace('#', 's')}`
                    return (
                      <label
                        key={tom}
                        htmlFor={id}
                        className={`w-full flex items-center justify-center gap-2 rounded-full px-2 py-1 text-[11px] font-medium transition cursor-pointer select-none ${
                          checked
                            ? 'bg-emerald-500 text-slate-900'
                            : 'bg-slate-900/80 text-slate-200'
                        }`}
                      >
                        <input
                          id={id}
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            const marcado = e.target.checked
                            setNovaMusicaTons((prev) => {
                              if (marcado) {
                                return prev.includes(tom) ? prev : [...prev, tom]
                              }
                              return prev.filter((t) => t !== tom)
                            })
                          }}
                          className="h-4 w-4 rounded border-0 bg-transparent text-emerald-500 focus:ring-0 accent-emerald-500"
                        />
                        <span>{tom}</span>
                      </label>
                    )
                  })}
                </div>
              </div>
            </div>

            {/* Categoria */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-300">Categoria principal</label>
              <select
                className="w-full rounded-xl bg-slate-900/80 border border-slate-700/70 px-3 py-2 text-xs text-slate-50 outline-none focus:ring-1 focus:ring-emerald-500"
                value={novaMusicaCategoriaId}
                onChange={(e) => setNovaMusicaCategoriaId(e.target.value)}
              >
                <option value="">Selecione</option>
                {categorias.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.nome}
                  </option>
                ))}
              </select>
            </div>

            {/* Momento */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-300">Momento de culto</label>
              <select
                className="w-full rounded-xl bg-slate-900/80 border border-slate-700/70 px-3 py-2 text-xs text-slate-50 outline-none focus:ring-1 focus:ring-emerald-500"
                value={novaMusicaMomentoId}
                onChange={(e) => setNovaMusicaMomentoId(e.target.value)}
              >
                <option value="">Selecione</option>
                {momentos.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.nome}
                  </option>
                ))}
              </select>
            </div>

            {/* Estilo */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-300">Estilo</label>
              <select
                className="w-full rounded-xl bg-slate-900/80 border border-slate-700/70 px-3 py-2 text-xs text-slate-50 outline-none focus:ring-1 focus:ring-emerald-500"
                value={novaMusicaEstiloId}
                onChange={(e) => setNovaMusicaEstiloId(e.target.value)}
              >
                <option value="">Selecione</option>
                {estilos.map((est) => (
                  <option key={est.id} value={est.id}>
                    {est.nome}
                  </option>
                ))}
              </select>
            </div>

            {/* Possui VS como toggle */}
            <div className="flex items-center justify-between rounded-2xl bg-slate-900/80 px-3 py-2.5 border border-slate-700/70">
              <div className="flex flex-col">
                <span className="text-xs font-medium text-slate-200">Possui VS</span>
                <span className="text-[11px] text-slate-400">Marque se a música possui trilha de voz guia.</span>
              </div>
              <input
                type="checkbox"
                checked={novaMusicaPossuiVs}
                onChange={(e) => setNovaMusicaPossuiVs(e.target.checked)}
                className="h-5 w-5 rounded border-0 bg-transparent text-emerald-500 focus:ring-0 accent-emerald-500"
              />
            </div>

            {/* Link da música */}
            <div className="space-y-1">
              <label className="text-xs font-medium text-slate-300">Link da música</label>
              <input
                type="url"
                className="w-full rounded-xl bg-slate-900/80 border border-slate-700/70 px-3 py-2.5 text-sm text-slate-50 placeholder:text-slate-500 outline-none focus:ring-1 focus:ring-emerald-500"
                placeholder="https://www.youtube.com/..."
                value={novaMusicaLink}
                onChange={(e) => setNovaMusicaLink(e.target.value)}
              />
            </div>

            {/* Botão submit */}
            <div className="pt-2">
              <button
                type="submit"
                disabled={savingMusica}
                className="w-full inline-flex items-center justify-center rounded-full bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-900 hover:bg-emerald-400 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {savingMusica ? 'Salvando...' : 'Adicionar música'}
              </button>
            </div>
          </form>
        </section>
      )}

      {confirmDialogOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[2147483647] flex items-center justify-center bg-white px-4"
            style={{
              position: 'fixed',
              inset: 0,
              zIndex: 2147483647,
              backgroundColor: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              paddingLeft: '1rem',
              paddingRight: '1rem',
            }}
          >
            <div className="w-full max-w-md rounded-2xl bg-slate-900 border border-slate-700 p-5 shadow-xl">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-slate-100">{confirmDialogTitle}</p>
                  <p className="mt-1 text-[11px] text-slate-400">{confirmDialogMessage}</p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    if (confirmDialogLoading) return
                    setConfirmDialogOpen(false)
                  }}
                  className="text-slate-400 hover:text-slate-200 text-sm"
                  aria-label="Fechar"
                >
                  ✕
                </button>
              </div>

              <div className="mt-4 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    if (confirmDialogLoading) return
                    setConfirmDialogOpen(false)
                  }}
                  className="px-3 py-2 rounded-xl border border-slate-700/70 text-slate-200 hover:bg-slate-800"
                  disabled={confirmDialogLoading}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={async () => {
                    if (!confirmDialogOnConfirm) return
                    if (confirmDialogLoading) return
                    try {
                      setConfirmDialogLoading(true)
                      await confirmDialogOnConfirm()
                      setConfirmDialogOpen(false)
                    } finally {
                      setConfirmDialogLoading(false)
                    }
                  }}
                  className="px-3 py-2 rounded-xl bg-red-600 text-[11px] font-semibold text-white hover:bg-red-500"
                  disabled={confirmDialogLoading}
                >
                  {confirmDialogLoading ? 'Aguarde...' : confirmDialogActionLabel}
                </button>
              </div>
            </div>
          </div>,
          modalRoot ?? document.body,
        )}
    </main>
  )
}
