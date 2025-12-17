import { useCallback, useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import { supabase } from '../lib/supabase'
import type { AppUser, Evento, Escala as EscalaType, Indisponibilidade, Escalado, Usuario, Musica, EscalaMusica } from '../types'

interface EscalaProps {
  user: AppUser
}

export function Escala({ user }: EscalaProps) {
  const [eventos, setEventos] = useState<Evento[]>([])
  const [escalas, setEscalas] = useState<EscalaType[]>([])
  const [indisponibilidades, setIndisponibilidades] = useState<Indisponibilidade[]>([])
  const [todasIndisponibilidades, setTodasIndisponibilidades] = useState<Indisponibilidade[]>([])
  const [escalados, setEscalados] = useState<Escalado[]>([])
  const [membros, setMembros] = useState<Usuario[]>([])
  const [musicas, setMusicas] = useState<Musica[]>([])
  const [escalaMusicas, setEscalaMusicas] = useState<EscalaMusica[]>([])
  const [eventoError, setEventoError] = useState<string | null>(null)
  const [indisponibilidadeError, setIndisponibilidadeError] = useState<string | null>(null)
  const [savingIndisponibilidade, setSavingIndisponibilidade] = useState(false)

  const EVENTOS_POR_PAGINA = 3
  const [paginaEventos, setPaginaEventos] = useState(1)

  // Filtros para "Indisponibilidades da Equipe" (somente Líder/Admin)
  const [filtroEquipeMembroId, setFiltroEquipeMembroId] = useState<string>('todos')
  const [filtroEquipeDataInicio, setFiltroEquipeDataInicio] = useState<string>('')
  const [filtroEquipeDataFim, setFiltroEquipeDataFim] = useState<string>('')

  // Mensagem de sucesso
  const [mensagemSucesso, setMensagemSucesso] = useState<string | null>(null)

  const [modalRoot, setModalRoot] = useState<HTMLElement | null>(null)

  const [confirmDialogOpen, setConfirmDialogOpen] = useState(false)
  const [confirmDialogTitle, setConfirmDialogTitle] = useState('')
  const [confirmDialogMessage, setConfirmDialogMessage] = useState('')
  const [confirmDialogActionLabel, setConfirmDialogActionLabel] = useState('Confirmar')
  const [confirmDialogOnConfirm, setConfirmDialogOnConfirm] = useState<null | (() => Promise<void>)>(
    null,
  )
  const [confirmDialogLoading, setConfirmDialogLoading] = useState(false)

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

  const carregarEventos = useCallback(async () => {
    try {
      setEventoError(null)
      const { data, error } = await supabase
        .from('eventos')
        .select('*')
        .eq('igreja_id', user.igrejaId)
        .gte('data', new Date().toISOString().split('T')[0])
        .order('data', { ascending: true })
        .order('hora', { ascending: true })

      if (error) {
        setEventoError(error.message)
        return
      }

      setEventos((data as Evento[]) ?? [])
    } catch (e) {
      console.error(e)
      setEventoError('Erro ao carregar eventos.')
    }
  }, [user.igrejaId])

  const carregarEscalas = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('escalas')
        .select('*')
        .eq('igreja_id', user.igrejaId)

      if (error) {
        console.error('Erro ao carregar escalas:', error)
        return
      }

      setEscalas((data as EscalaType[]) ?? [])
    } catch (e) {
      console.error('Erro ao carregar escalas:', e)
    }
  }, [user.igrejaId])

  const carregarIndisponibilidades = useCallback(async () => {
    try {
      setIndisponibilidadeError(null)
      const { data, error } = await supabase
        .from('indisponibilidades')
        .select('*')
        .eq('usuario_id', user.id)
        .gte('data', new Date().toISOString().split('T')[0])
        .order('data', { ascending: true })

      if (error) {
        setIndisponibilidadeError(error.message)
        return
      }

      setIndisponibilidades((data as Indisponibilidade[]) ?? [])
    } catch (e) {
      console.error(e)
      setIndisponibilidadeError('Erro ao carregar indisponibilidades.')
    }
  }, [user.id])

  const carregarEscalados = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('escalados')
        .select(`
          *,
          usuario:usuarios(id, nome)
        `)
        .in(
          'escala_id',
          escalas.map((e) => e.id)
        )

      if (error) {
        console.error('Erro ao carregar escalados:', error)
        return
      }

      setEscalados((data as unknown as Escalado[]) ?? [])
    } catch (e) {
      console.error('Erro ao carregar escalados:', e)
    }
  }, [escalas])

  const carregarMembros = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('usuarios')
        .select('id, nome, papel, funcoes')
        .eq('igreja_id', user.igrejaId)
        .order('nome', { ascending: true })

      if (error) {
        console.error('Erro ao carregar membros:', error)
        return
      }

      console.log('Membros carregados:', data, 'User ID:', user.id)
      setMembros((data as Usuario[]) ?? [])
    } catch (e) {
      console.error('Erro ao carregar membros:', e)
    }
  }, [user.igrejaId, user.id])

  // Carrega todas as indisponibilidades da igreja (para filtrar membros ao escalar)
  const carregarTodasIndisponibilidades = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('indisponibilidades')
        .select('*')
        .eq('igreja_id', user.igrejaId)
        .gte('data', new Date().toISOString().split('T')[0])

      if (error) {
        console.error('Erro ao carregar indisponibilidades da igreja:', error)
        return
      }

      setTodasIndisponibilidades((data as Indisponibilidade[]) ?? [])
    } catch (e) {
      console.error('Erro ao carregar indisponibilidades da igreja:', e)
    }
  }, [user.igrejaId])

  const carregarMusicas = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('musicas')
        .select('id, nome, tons')
        .eq('igreja_id', user.igrejaId)
        .order('nome', { ascending: true })

      if (error) {
        console.error('Erro ao carregar músicas:', error)
        return
      }

      setMusicas((data as Musica[]) ?? [])
    } catch (e) {
      console.error('Erro ao carregar músicas:', e)
    }
  }, [user.igrejaId])

  const carregarEscalaMusicas = useCallback(async () => {
    if (escalas.length === 0) return

    try {
      const { data, error } = await supabase
        .from('escala_musicas')
        .select(`
          id,
          escala_id,
          musica_id,
          tom_escolhido,
          ordem,
          created_at,
          musica:musicas(id, nome, tons)
        `)
        .in('escala_id', escalas.map((e) => e.id))
        .order('ordem', { ascending: true })

      if (error) {
        console.error('Erro ao carregar músicas da escala:', error)
        return
      }

      setEscalaMusicas((data as unknown as EscalaMusica[]) ?? [])
    } catch (e) {
      console.error('Erro ao carregar músicas da escala:', e)
    }
  }, [escalas])

  useEffect(() => {
    void carregarEventos()
    void carregarIndisponibilidades()
    void carregarEscalas()
    void carregarMembros()
    void carregarMusicas()
    void carregarTodasIndisponibilidades()
  }, [
    carregarEscalas,
    carregarEventos,
    carregarIndisponibilidades,
    carregarMembros,
    carregarMusicas,
    carregarTodasIndisponibilidades,
  ])

  useEffect(() => {
    if (escalas.length > 0) {
      void carregarEscalados()
      void carregarEscalaMusicas()
    }
  }, [carregarEscalaMusicas, carregarEscalados, escalas.length])

  useEffect(() => {
    const totalPaginas = Math.max(1, Math.ceil(eventos.length / EVENTOS_POR_PAGINA))
    setPaginaEventos((prev) => (prev > totalPaginas ? totalPaginas : prev))
  }, [EVENTOS_POR_PAGINA, eventos.length])

  // Estados do formulário de indisponibilidade
  const [novaIndispData, setNovaIndispData] = useState('')
  const [novaIndispDataFim, setNovaIndispDataFim] = useState('')
  const [novaIndispMotivo, setNovaIndispMotivo] = useState('')
  const [marcarPeriodo, setMarcarPeriodo] = useState(false)

  // Estados do formulário de eventos (líder/admin)
  const [novoEventoTipo, setNovoEventoTipo] = useState<'culto' | 'ensaio'>('culto')
  const [novoEventoData, setNovoEventoData] = useState('')
  const [novoEventoHora, setNovoEventoHora] = useState('')

  // Estados para montagem de escala
  const [eventoSelecionadoId, setEventoSelecionadoId] = useState<string | null>(null)
  const [novoEscaladoUsuarioId, setNovoEscaladoUsuarioId] = useState('')
  const [novoEscaladoFuncao, setNovoEscaladoFuncao] = useState('')
  const [escalaError, setEscalaError] = useState<string | null>(null)

  // Estados para músicas da escala
  const [novaMusicaId, setNovaMusicaId] = useState('')
  const [novaMusicaTom, setNovaMusicaTom] = useState('')

  // Funções CRUD - Indisponibilidades
  const criarIndisponibilidade = async (event: React.FormEvent) => {
    event.preventDefault()
    
    if (!novaIndispData) {
      setIndisponibilidadeError('Por favor, selecione uma data.')
      return
    }

    // Validar data futura
    const hoje = new Date().toISOString().split('T')[0]
    if (novaIndispData < hoje) {
      setIndisponibilidadeError('Só é possível marcar indisponibilidades para datas futuras.')
      return
    }

    // Se for período, validar data_fim
    if (marcarPeriodo) {
      if (!novaIndispDataFim) {
        setIndisponibilidadeError('Por favor, selecione a data final do período.')
        return
      }
      if (novaIndispDataFim < novaIndispData) {
        setIndisponibilidadeError('A data final deve ser igual ou posterior à data inicial.')
        return
      }
      if (novaIndispDataFim < hoje) {
        setIndisponibilidadeError('A data final deve ser futura.')
        return
      }
    }

    // Verificar se o usuário está escalado em alguma data do período
    const dataInicio = novaIndispData
    const dataFim = marcarPeriodo ? novaIndispDataFim : novaIndispData

    // Buscar eventos nas datas selecionadas
    const eventosNasDatas = eventos.filter((ev) => ev.data >= dataInicio && ev.data <= dataFim)
    
    for (const evento of eventosNasDatas) {
      const escala = escalas.find((e) => e.evento_id === evento.id)
      if (escala) {
        const escalado = escalados.find(
          (esc) => esc.escala_id === escala.id && esc.usuario_id === user.id
        )
        if (escalado) {
          const dataEvento = new Date(evento.data + 'T00:00:00').toLocaleDateString('pt-BR')
          setIndisponibilidadeError(
            `Você está escalado para ${evento.tipo === 'culto' ? 'o culto' : 'o ensaio'} de ${dataEvento}. Não é possível marcar indisponibilidade.`
          )
          return
        }
      }
    }

    setSavingIndisponibilidade(true)
    setIndisponibilidadeError(null)

    try {
      const { error } = await supabase.from('indisponibilidades').insert({
        usuario_id: user.id,
        igreja_id: user.igrejaId,
        data: novaIndispData,
        data_fim: marcarPeriodo ? novaIndispDataFim : null,
        motivo: novaIndispMotivo.trim() || null,
      })

      if (error) {
        if (error.code === '23505') {
          setIndisponibilidadeError('Você já marcou indisponibilidade para esta data.')
        } else {
          setIndisponibilidadeError(error.message)
        }
        return
      }

      setNovaIndispData('')
      setNovaIndispDataFim('')
      setNovaIndispMotivo('')
      setMarcarPeriodo(false)
      await carregarIndisponibilidades()
    } catch (e) {
      console.error(e)
      setIndisponibilidadeError('Erro ao marcar indisponibilidade.')
    } finally {
      setSavingIndisponibilidade(false)
    }
  }

  const excluirIndisponibilidade = async (id: string) => {
    abrirConfirmacao({
      title: 'Remover indisponibilidade',
      message: 'Tem certeza que deseja remover esta indisponibilidade?',
      actionLabel: 'Remover',
      onConfirm: async () => {
        setSavingIndisponibilidade(true)
        setIndisponibilidadeError(null)

        try {
          const { error } = await supabase.from('indisponibilidades').delete().eq('id', id)

          if (error) {
            if (error.code === '42501') {
              setIndisponibilidadeError(
                'Não é possível remover esta indisponibilidade. Já existe escala publicada para esta data.',
              )
            } else {
              setIndisponibilidadeError(error.message)
            }
            return
          }

          await carregarIndisponibilidades()
        } catch (e) {
          console.error(e)
          setIndisponibilidadeError('Erro ao remover indisponibilidade.')
        } finally {
          setSavingIndisponibilidade(false)
        }
      },
    })
  }

  // Eventos (líder/admin)
  const criarEvento = async (event: React.FormEvent) => {
    event.preventDefault()

    if (!novoEventoData || !novoEventoHora) {
      setEventoError('Data e hora são obrigatórias.')
      return
    }

    // Validar data futura
    const hoje = new Date().toISOString().split('T')[0]
    if (novoEventoData < hoje) {
      setEventoError('Só é possível criar eventos para datas futuras.')
      return
    }

    try {
      setEventoError(null)
      const { error } = await supabase.from('eventos').insert({
        igreja_id: user.igrejaId,
        tipo: novoEventoTipo,
        data: novoEventoData,
        hora: novoEventoHora,
      })

      if (error) {
        if (error.code === '23505') {
          setEventoError('Já existe um evento deste tipo nesta data e horário.')
        } else {
          setEventoError(error.message)
        }
        return
      }

      setNovoEventoData('')
      setNovoEventoHora('')
      setNovoEventoTipo('culto')
      await carregarEventos()
    } catch (e) {
      console.error(e)
      setEventoError('Erro ao criar evento.')
    }
  }

  const excluirEvento = async (id: string) => {
    abrirConfirmacao({
      title: 'Excluir evento',
      message: 'Tem certeza que deseja excluir este evento?',
      actionLabel: 'Excluir',
      onConfirm: async () => {
        try {
          setEventoError(null)
          const { error } = await supabase.from('eventos').delete().eq('id', id)

          if (error) {
            setEventoError(error.message)
            return
          }

          await carregarEventos()
        } catch (e) {
          console.error(e)
          setEventoError('Erro ao excluir evento.')
        }
      },
    })
  }

  const obterOuCriarEscala = async (eventoId: string): Promise<EscalaType | null> => {
    // Verifica se já existe escala em memória
    const existente = escalas.find((e) => e.evento_id === eventoId)
    if (existente) return existente

    try {
      const { data, error } = await supabase
        .from('escalas')
        .insert({
          evento_id: eventoId,
          igreja_id: user.igrejaId,
          publicada: false,
          observacoes: null,
          criado_por: user.id,
        })
        .select('*')
        .single()

      if (error) {
        console.error('Erro ao criar escala:', error)
        setEscalaError('Erro ao criar escala para este evento.')
        return null
      }

      const novaEscala = data as EscalaType
      setEscalas((prev) => [...prev, novaEscala])
      return novaEscala
    } catch (e) {
      console.error('Erro ao criar escala:', e)
      setEscalaError('Erro ao criar escala para este evento.')
      return null
    }
  }

  const adicionarEscalado = async () => {
    if (!eventoSelecionadoId) return
    if (!novoEscaladoUsuarioId || !novoEscaladoFuncao.trim()) {
      setEscalaError('Selecione um membro e informe a função.')
      return
    }

    try {
      setEscalaError(null)
      // Verifica se há conflito de indisponibilidade para o membro na data do evento selecionado
      const evento = eventos.find((e) => e.id === eventoSelecionadoId)
      if (!evento) {
        setEscalaError('Evento não encontrado. Atualize a página e tente novamente.')
        return
      }

      const { data: indispsData, error: indispsError } = await supabase
        .from('indisponibilidades')
        .select('*')
        .eq('usuario_id', novoEscaladoUsuarioId)

      if (indispsError) {
        console.error('Erro ao verificar indisponibilidades:', indispsError)
      } else if (indispsData) {
        const conflitos = (indispsData as Indisponibilidade[]).filter((ind) => {
          const inicio = ind.data
          const fim = ind.data_fim ?? ind.data
          return evento.data >= inicio && evento.data <= fim
        })

        if (conflitos.length > 0) {
          const conflito = conflitos[0]
          const inicioFmt = new Date(conflito.data + 'T00:00:00').toLocaleDateString('pt-BR')
          const fimFmt = conflito.data_fim
            ? new Date(conflito.data_fim + 'T00:00:00').toLocaleDateString('pt-BR')
            : null
          const periodoTexto = fimFmt && conflito.data_fim !== conflito.data
            ? `${inicioFmt} até ${fimFmt}`
            : inicioFmt

          setEscalaError(
            `Conflito de indisponibilidade: este membro marcou que não pode neste período (${periodoTexto}). Motivo: ${
              conflito.motivo ?? 'não informado'
            }.`,
          )
          return
        }
      }

      const escala = await obterOuCriarEscala(eventoSelecionadoId)
      if (!escala) return

      const { error } = await supabase.from('escalados').insert({
        escala_id: escala.id,
        usuario_id: novoEscaladoUsuarioId,
        funcao: novoEscaladoFuncao.trim(),
      })

      if (error) {
        if (error.code === '23505') {
          setEscalaError('Este membro já está escalado com esta função neste evento.')
        } else {
          setEscalaError(error.message)
        }
        return
      }

      setNovoEscaladoUsuarioId('')
      setNovoEscaladoFuncao('')
      await carregarEscalados()
    } catch (e) {
      console.error('Erro ao adicionar escalado:', e)
      setEscalaError('Erro ao adicionar membro à escala.')
    }
  }

  const removerEscalado = async (id: string) => {
    abrirConfirmacao({
      title: 'Remover membro',
      message: 'Remover este membro da escala?',
      actionLabel: 'Remover',
      onConfirm: async () => {
        try {
          setEscalaError(null)
          const { error } = await supabase.from('escalados').delete().eq('id', id)

          if (error) {
            setEscalaError(error.message)
            return
          }

          await carregarEscalados()
        } catch (e) {
          console.error('Erro ao remover escalado:', e)
          setEscalaError('Erro ao remover membro da escala.')
        }
      },
    })
  }

  // Funções CRUD - Músicas da Escala
  const adicionarMusicaEscala = async (eventoId: string) => {
    if (!novaMusicaId) {
      setEscalaError('Selecione uma música.')
      return
    }

    try {
      setEscalaError(null)
      const escala = await obterOuCriarEscala(eventoId)
      if (!escala) return

      // Calcula a próxima ordem
      const musicasDoEvento = escalaMusicas.filter((em) => em.escala_id === escala.id)
      const proximaOrdem = musicasDoEvento.length > 0
        ? Math.max(...musicasDoEvento.map((em) => em.ordem)) + 1
        : 1

      const { error } = await supabase.from('escala_musicas').insert({
        escala_id: escala.id,
        musica_id: novaMusicaId,
        tom_escolhido: novaMusicaTom || null,
        ordem: proximaOrdem,
      })

      if (error) {
        if (error.code === '23505') {
          setEscalaError('Esta música já está na escala deste evento.')
        } else {
          setEscalaError(error.message)
        }
        return
      }

      setNovaMusicaId('')
      setNovaMusicaTom('')
      await carregarEscalaMusicas()
    } catch (e) {
      console.error('Erro ao adicionar música à escala:', e)
      setEscalaError('Erro ao adicionar música à escala.')
    }
  }

  const removerMusicaEscala = async (id: string) => {
    abrirConfirmacao({
      title: 'Remover música',
      message: 'Remover esta música da escala?',
      actionLabel: 'Remover',
      onConfirm: async () => {
        try {
          setEscalaError(null)
          const { error } = await supabase.from('escala_musicas').delete().eq('id', id)

          if (error) {
            setEscalaError(error.message)
            return
          }

          await carregarEscalaMusicas()
        } catch (e) {
          console.error('Erro ao remover música da escala:', e)
          setEscalaError('Erro ao remover música da escala.')
        }
      },
    })
  }

  const publicarEscala = async (eventoId: string) => {
    abrirConfirmacao({
      title: 'Publicar escala',
      message: 'Após publicada, não será possível editar a escala deste evento. Deseja continuar?',
      actionLabel: 'Publicar',
      onConfirm: async () => {
        try {
          console.log('publicarEscala chamado para evento', eventoId)
          setEscalaError(null)

          const escala = await obterOuCriarEscala(eventoId)
          if (!escala) return

          const { error } = await supabase
            .from('escalas')
            .update({ publicada: true })
            .eq('id', escala.id)

          if (error) {
            setEscalaError(error.message)
            return
          }

          // Atualiza estado local
          setEscalas((prev) =>
            prev.map((e) => (e.id === escala.id ? { ...e, publicada: true } : e)),
          )

          // Mostra mensagem de sucesso
          setMensagemSucesso('✅ Escala publicada com sucesso!')
          setTimeout(() => setMensagemSucesso(null), 4000)

          // Notificação por email aos escalados (opcional)
          try {
            // Carrega dados do evento
            const { data: eventoData, error: eventoErr } = await supabase
              .from('eventos')
              .select('*')
              .eq('id', eventoId)
              .single()

            if (eventoErr || !eventoData) {
              console.error('Erro ao carregar evento para notificação:', eventoErr)
            } else {
              // Carrega escalados da escala
              const { data: escaladosData, error: escaladosErr } = await supabase
                .from('escalados')
                .select('id, usuario_id, funcao')
                .eq('escala_id', escala.id)

              if (escaladosErr || !escaladosData || escaladosData.length === 0) {
                console.error('Nenhum escalado encontrado para notificação ou erro:', escaladosErr)
              } else {
                const usuarioIds = Array.from(new Set(escaladosData.map((e) => e.usuario_id)))

                const { data: usuariosData, error: usuariosErr } = await supabase
                  .from('usuarios')
                  .select('id, nome, email')
                  .in('id', usuarioIds)

                if (usuariosErr || !usuariosData) {
                  console.error('Erro ao carregar usuários para notificação:', usuariosErr)
                } else {
                  const escaladosComContato = escaladosData
                    .map((e) => {
                      const usuario = usuariosData.find((u) => u.id === e.usuario_id)
                      if (!usuario || !usuario.email) return null
                      return {
                        usuarioId: usuario.id as string,
                        nome: (usuario.nome as string | null) ?? 'Membro',
                        email: usuario.email as string,
                        funcao: e.funcao as string | null,
                      }
                    })
                    .filter((x) => x !== null) as {
                      usuarioId: string
                      nome: string
                      email: string
                      funcao: string | null
                    }[]

                  if (escaladosComContato.length > 0) {
                    // Chama Edge Function que enviará os emails
                    const { error: fnError } = await supabase.functions.invoke(
                      'notify_escala_publicada',
                      {
                        body: {
                          igrejaNome: user.igrejaNome,
                          evento: {
                            id: eventoData.id,
                            tipo: eventoData.tipo,
                            data: eventoData.data,
                            hora: eventoData.hora,
                          },
                          escalaId: escala.id,
                          escalados: escaladosComContato,
                        },
                      },
                    )

                    if (fnError) {
                      console.error('Erro ao chamar notify_escala_publicada:', fnError)
                    }
                  }
                }
              }
            }
          } catch (notifyErr) {
            console.error('Erro inesperado ao preparar notificações de escala publicada:', notifyErr)
          }
        } catch (e) {
          console.error('Erro ao publicar escala:', e)
          setEscalaError('Erro ao publicar escala.')
        }
      },
    })
  }

  const totalPaginasEventos = Math.max(1, Math.ceil(eventos.length / EVENTOS_POR_PAGINA))
  const eventosPaginaAtual = eventos.slice(
    (paginaEventos - 1) * EVENTOS_POR_PAGINA,
    paginaEventos * EVENTOS_POR_PAGINA,
  )

  return (
    <main className="space-y-4">
      <section className="rounded-2xl bg-slate-900/60 p-4 shadow-sm">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div>
            <h2 className="text-sm font-semibold text-slate-100">🎛️ Escala de Louvor</h2>
            <p className="text-[11px] text-slate-400">Agenda, montagem de escala e indisponibilidades</p>
          </div>
        </div>
        
        <div className="space-y-4">
          <div>
            <h3 className="text-sm font-semibold mb-2">📅 Agenda de Eventos</h3>
            <p className="text-xs text-slate-400 mb-3">
              Visualize cultos e ensaios futuros e gerencie as escalas.
            </p>
            
            {(eventoError || escalaError) && (
              <p className="mb-3 text-[11px] text-red-300 bg-red-950/40 border border-red-500/40 rounded-xl px-3 py-2">
                {eventoError || escalaError}
              </p>
            )}

            {(user.papel === 'admin' || user.papel === 'lider') && (
              <form onSubmit={criarEvento} className="mb-4 rounded-2xl bg-slate-900/60 border border-slate-700/70 p-4">
                <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                  <div className="col-span-2 md:col-span-1">
                    <label className="block text-[10px] text-slate-400 mb-1" htmlFor="tipo">
                      Tipo *
                    </label>
                    <select
                      id="tipo"
                      value={novoEventoTipo}
                      onChange={(e) => setNovoEventoTipo(e.target.value as 'culto' | 'ensaio')}
                      className="w-full rounded-xl border border-slate-700/70 bg-slate-900/80 px-3 py-2 text-xs text-slate-50 outline-none focus:ring-1 focus:ring-emerald-500"
                    >
                      <option value="culto">Culto</option>
                      <option value="ensaio">Ensaio</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1" htmlFor="dataEvento">
                      Data *
                    </label>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">
                        📅
                      </span>
                      <input
                        id="dataEvento"
                        type="date"
                        value={novoEventoData}
                        onChange={(e) => setNovoEventoData(e.target.value)}
                        min={new Date().toISOString().split('T')[0]}
                        required
                        className="w-full rounded-xl border border-slate-700/70 bg-slate-900/80 pl-9 pr-3 py-2 text-xs text-slate-50 outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                    </div>
                  </div>
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1" htmlFor="horaEvento">
                      Hora *
                    </label>
                    <input
                      id="horaEvento"
                      type="time"
                      value={novoEventoHora}
                      onChange={(e) => setNovoEventoHora(e.target.value)}
                      required
                      className="w-full rounded-xl border border-slate-700/70 bg-slate-900/80 px-3 py-2 text-xs text-slate-50 outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>
                  <div className="col-span-2 md:col-span-1 flex items-end">
                    <button
                      type="submit"
                      className="w-full inline-flex items-center justify-center rounded-xl bg-slate-950 px-4 py-2 text-xs font-semibold text-slate-50 hover:bg-slate-900"
                    >
                      Criar evento
                    </button>
                  </div>
                </div>
              </form>
            )}

            {(user.papel === 'admin' || user.papel === 'lider') && (
              <div className="my-4 border-t border-slate-700/70" />
            )}
            
            {eventos.length === 0 ? (
              <div className="bg-slate-900/60 border border-slate-700/60 rounded-2xl p-5 text-center text-sm text-slate-400">
                Nenhum evento cadastrado ainda.
                {(user.papel === 'admin' || user.papel === 'lider') && (
                  <p className="mt-2 text-xs text-emerald-400">
                    Em breve você poderá criar eventos e montar escalas!
                  </p>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {eventosPaginaAtual.map((evento) => {
                  const escalaDoEvento = escalas.find((e) => e.evento_id === evento.id)
                  const escaladosDoEvento = escalaDoEvento
                    ? escalados.filter((e) => e.escala_id === escalaDoEvento.id)
                    : []

                  const escalaPublicada = escalaDoEvento?.publicada ?? false
                  const musicasDoEvento = escalaDoEvento
                    ? escalaMusicas.filter((em) => em.escala_id === escalaDoEvento.id)
                    : []

                  return (
                    <div
                      key={evento.id}
                      className="bg-slate-900/60 border border-slate-700/60 rounded-2xl p-3 space-y-2 shadow-sm hover:bg-slate-800/70 transition-colors"
                    >
                      <div className="flex justify-between items-start gap-3">
                        <div className="min-w-0 flex-1">
                          <h3 className="text-lg font-bold text-slate-100 truncate">
                            {evento.tipo === 'culto' ? 'Culto' : 'Ensaio'}{' '}
                            {new Date(evento.data + 'T00:00:00').toLocaleDateString('pt-BR')} às {evento.hora}
                          </h3>
                        </div>

                        <div className="flex items-start gap-2 flex-wrap justify-end">
                          {escalaPublicada ? (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500 text-slate-900 border border-emerald-300/60 whitespace-nowrap font-semibold">
                              🟢 Escala publicada
                            </span>
                          ) : (
                            <span className="text-[10px] px-2 py-0.5 rounded-full bg-red-500/10 text-red-200 border border-red-500/30 whitespace-nowrap font-semibold">
                              🔴 Escala não publicada
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="border-t border-slate-700/70" />

                      <div className="space-y-1">
                        <p className="text-[11px] text-slate-400">🎵 Músicas</p>

                        {musicasDoEvento.length > 0 ? (
                          <ul className="text-[11px] pl-4 list-disc space-y-0.5 text-slate-200">
                            {musicasDoEvento.map((em) => (
                              <li key={em.id} className="flex items-start justify-between gap-2">
                                <span className="min-w-0">
                                  {em.musica?.nome ?? 'Música'}
                                  {em.tom_escolhido ? ` | Tom: ${em.tom_escolhido}` : ''}
                                </span>
                                {(user.papel === 'admin' || user.papel === 'lider') && !escalaPublicada && (
                                  <button
                                    type="button"
                                    onClick={() => removerMusicaEscala(em.id)}
                                    aria-label="Remover música"
                                    className="shrink-0 h-7 w-7 inline-flex items-center justify-center rounded-xl border border-red-600/60 text-[12px] text-red-200 hover:bg-red-900/40"
                                  >
                                    🗑
                                  </button>
                                )}
                              </li>
                            ))}
                          </ul>
                        ) : (
                          <p className="text-[11px] text-slate-400">Nenhuma música adicionada para este evento.</p>
                        )}
                      </div>

                      <div className="border-t border-slate-700/70" />

                      <div className="space-y-1">
                        <p className="text-[11px] text-slate-400">👤 Membros escalados</p>

                        {escaladosDoEvento.length > 0 ? (
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                            {escaladosDoEvento.map((esc) => (
                              <div
                                key={esc.id}
                                className="flex items-center justify-between gap-2 text-[11px] text-slate-200"
                              >
                                <div className="min-w-0 flex items-center gap-2 flex-wrap">
                                  <span className="font-medium truncate">
                                    {esc.usuario?.nome ?? 'Membro'}
                                  </span>
                                  <span className="text-slate-400">- {esc.funcao}</span>
                                </div>
                                {(user.papel === 'admin' || user.papel === 'lider') && !escalaPublicada && (
                                  <button
                                    type="button"
                                    onClick={() => removerEscalado(esc.id)}
                                    aria-label="Remover membro"
                                    className="shrink-0 h-7 w-7 inline-flex items-center justify-center rounded-xl border border-red-600/60 text-[12px] text-red-200 hover:bg-red-900/40"
                                  >
                                    🗑
                                  </button>
                                )}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <p className="text-[11px] text-slate-400">Nenhum membro escalado ainda para este evento.</p>
                        )}
                      </div>

                      <div className="flex gap-2 flex-wrap justify-end pt-1">
                        {(user.papel === 'admin' || user.papel === 'lider') && (
                          <button
                            type="button"
                            onClick={() =>
                              setEventoSelecionadoId((prev) => (prev === evento.id ? null : evento.id))
                            }
                            className="px-3 py-2 rounded-xl border border-slate-700/70 bg-transparent text-[11px] text-slate-200 hover:bg-slate-800 whitespace-nowrap"
                          >
                            {eventoSelecionadoId === evento.id ? 'Fechar escala' : 'Montar escala'}
                          </button>
                        )}
                        {(user.papel === 'admin' || user.papel === 'lider') && !escalaPublicada && (
                          <button
                            type="button"
                            onClick={() => publicarEscala(evento.id)}
                            className="px-3 py-2 rounded-xl bg-slate-800 border border-slate-700/70 text-[11px] font-semibold text-slate-100 hover:bg-slate-700 whitespace-nowrap"
                          >
                            Publicar escala
                          </button>
                        )}
                        {user.papel === 'admin' && (
                          <button
                            type="button"
                            onClick={() => excluirEvento(evento.id)}
                            className="px-3 py-2 rounded-xl bg-red-600 text-[11px] font-semibold text-white hover:bg-red-500 whitespace-nowrap"
                          >
                            Excluir
                          </button>
                        )}
                      </div>

                      {/* Formulário de montagem de escala */}
                      {eventoSelecionadoId === evento.id &&
                        (user.papel === 'admin' || user.papel === 'lider') && (
                          <div className="mt-2 bg-slate-950/50 border border-slate-700/70 rounded-xl p-4 space-y-3">
                            <p className="text-[11px] text-slate-300 mb-1">
                              Selecione um membro da igreja e a função para este evento.
                            </p>
                            <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                              <div>
                                <label className="block text-[10px] font-medium text-slate-300 mb-1" htmlFor="membro">
                                  Membro
                                </label>
                                <select
                                  id="membro"
                                  value={novoEscaladoUsuarioId}
                                  onChange={(e) => setNovoEscaladoUsuarioId(e.target.value)}
                                  className="w-full rounded-xl border border-slate-700/70 bg-slate-900/80 px-3 py-2 text-xs text-slate-50 outline-none focus:ring-1 focus:ring-emerald-500"
                                >
                                  <option value="">Selecione um membro</option>
                                  {membros
                                    .filter((membro) => {
                                      const funcoes = membro.funcoes ?? []
                                      const temPerfil = funcoes.includes('voz') || funcoes.includes('musico')
                                      const isCurrentUser = membro.id === user.id

                                      // Regra: entra quem tem perfil (voz/músico) OU é o usuário logado
                                      if (!temPerfil && !isCurrentUser) return false

                                      // Filtra membros que NÃO estão indisponíveis na data do evento
                                      const indispDoMembro = todasIndisponibilidades.filter(
                                        (ind) => ind.usuario_id === membro.id
                                      )
                                      const estaIndisponivel = indispDoMembro.some((ind) => {
                                        const inicio = ind.data
                                        const fim = ind.data_fim ?? ind.data
                                        return evento.data >= inicio && evento.data <= fim
                                      })
                                      return !estaIndisponivel
                                    })
                                    .map((membro) => {
                                      const funcoesTexto = (membro.funcoes ?? [])
                                        .map((f) => (f === 'voz' ? 'Voz' : f === 'musico' ? 'Músico' : f))
                                        .join(', ')

                                      return (
                                        <option key={membro.id} value={membro.id}>
                                          {membro.nome ?? 'Sem nome'} ({membro.papel}
                                          {funcoesTexto ? ` • ${funcoesTexto}` : ''})
                                        </option>
                                      )
                                    })}
                                </select>
                              </div>
                              <div>
                                <label className="block text-[10px] font-medium text-slate-300 mb-1" htmlFor="funcao">
                                  Função
                                </label>
                                <input
                                  id="funcao"
                                  type="text"
                                  value={novoEscaladoFuncao}
                                  onChange={(e) => setNovoEscaladoFuncao(e.target.value)}
                                  placeholder="Ex: Voz, Teclado, Bateria..."
                                  className="w-full rounded-xl border border-slate-700/70 bg-slate-900/80 px-3 py-2 text-xs text-slate-50 placeholder:text-slate-500 outline-none focus:ring-1 focus:ring-emerald-500"
                                />
                              </div>
                              <div className="flex items-end">
                                <button
                                  type="button"
                                  onClick={adicionarEscalado}
                                  className="w-full inline-flex items-center justify-center rounded-xl bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-50 hover:bg-slate-900"
                                >
                                  Adicionar membro
                                </button>
                              </div>
                            </div>

                            {/* Formulário para adicionar músicas */}
                            <div className="border-t border-slate-700 pt-3 mt-3">
                              <p className="text-[11px] text-slate-300 mb-2">
                                Selecione as músicas e a tonalidade para este evento.
                              </p>
                              <div className="grid grid-cols-1 md:grid-cols-3 gap-2">
                                <div>
                                  <label className="block text-[10px] font-medium text-slate-300 mb-1" htmlFor="musica">
                                    Música
                                  </label>
                                  <select
                                    id="musica"
                                    value={novaMusicaId}
                                    onChange={(e) => {
                                      setNovaMusicaId(e.target.value)
                                      setNovaMusicaTom('') // Limpa o tom ao trocar de música
                                    }}
                                    className="w-full rounded-xl border border-slate-700/70 bg-slate-900/80 px-3 py-2 text-xs text-slate-50 outline-none focus:ring-1 focus:ring-emerald-500"
                                  >
                                    <option value="">Selecione uma música</option>
                                    {musicas.map((m) => (
                                      <option key={m.id} value={m.id}>
                                        {m.nome} {m.tons && m.tons.length > 0 ? `(${m.tons.join(', ')})` : ''}
                                      </option>
                                    ))}
                                  </select>
                                </div>
                                <div>
                                  <label className="block text-[10px] font-medium text-slate-300 mb-1" htmlFor="tom">
                                    Tom
                                  </label>
                                  {(() => {
                                    const musicaSelecionada = musicas.find((m) => m.id === novaMusicaId)
                                    const tonsDisponiveis = musicaSelecionada?.tons ?? []

                                    return tonsDisponiveis.length > 0 ? (
                                      <select
                                        id="tom"
                                        value={novaMusicaTom}
                                        onChange={(e) => setNovaMusicaTom(e.target.value)}
                                        className="w-full rounded-xl border border-slate-700/70 bg-slate-900/80 px-3 py-2 text-xs text-slate-50 outline-none focus:ring-1 focus:ring-emerald-500"
                                      >
                                        <option value="">Selecione o tom</option>
                                        {tonsDisponiveis.map((tom) => (
                                          <option key={tom} value={tom}>
                                            {tom}
                                          </option>
                                        ))}
                                      </select>
                                    ) : (
                                      <input
                                        id="tom"
                                        type="text"
                                        value={novaMusicaTom}
                                        onChange={(e) => setNovaMusicaTom(e.target.value)}
                                        placeholder="Ex: C, G, D..."
                                        className="w-full rounded-xl border border-slate-700/70 bg-slate-900/80 px-3 py-2 text-xs text-slate-50 placeholder:text-slate-500 outline-none focus:ring-1 focus:ring-emerald-500"
                                      />
                                    )
                                  })()}
                                </div>
                                <div className="flex items-end">
                                  <button
                                    type="button"
                                    onClick={() => adicionarMusicaEscala(evento.id)}
                                    className="w-full inline-flex items-center justify-center rounded-xl bg-slate-950 px-3 py-2 text-xs font-semibold text-slate-50 hover:bg-slate-900"
                                  >
                                    Adicionar música
                                  </button>
                                </div>
                              </div>
                            </div>
                          </div>
                        )}
                    </div>
                  )
                })}

                {eventos.length > EVENTOS_POR_PAGINA && (
                  <div className="flex items-center justify-between gap-2 pt-2">
                    <button
                      type="button"
                      onClick={() => setPaginaEventos((p) => Math.max(1, p - 1))}
                      disabled={paginaEventos <= 1}
                      className="px-3 py-2 rounded-xl border border-slate-700/70 bg-transparent text-[11px] text-slate-200 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Anterior
                    </button>
                    <p className="text-[11px] text-slate-400">
                      Página {paginaEventos} de {totalPaginasEventos}
                    </p>
                    <button
                      type="button"
                      onClick={() => setPaginaEventos((p) => Math.min(totalPaginasEventos, p + 1))}
                      disabled={paginaEventos >= totalPaginasEventos}
                      className="px-3 py-2 rounded-xl border border-slate-700/70 bg-transparent text-[11px] text-slate-200 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Próxima
                    </button>
                  </div>
                )}

                <p className="pt-1 text-[11px] text-slate-500">
                  Total: {eventos.length} eventos
                </p>
              </div>
            )}
          </div>

          <div className="border-t border-slate-700 pt-4">
            <h3 className="text-sm font-semibold mb-2">❌ Minhas Indisponibilidades</h3>
            <p className="text-xs text-slate-400 mb-3">
              Marque as datas em que você não poderá participar.
            </p>

            {/* Formulário para Marcar Indisponibilidade */}
            <form onSubmit={criarIndisponibilidade} className="mb-4 rounded-2xl bg-slate-900/60 border border-slate-700/70 p-4">
              {/* Toggle Período */}
              <div className="mb-3 flex items-center gap-2">
                <input
                  id="marcarPeriodo"
                  type="checkbox"
                  checked={marcarPeriodo}
                  onChange={(e) => {
                    setMarcarPeriodo(e.target.checked)
                    if (!e.target.checked) {
                      setNovaIndispDataFim('')
                    }
                  }}
                  className="w-4 h-4 rounded border-slate-600 bg-slate-800 text-emerald-500 focus:ring-2 focus:ring-emerald-500"
                />
                <label htmlFor="marcarPeriodo" className="text-[11px] font-medium text-slate-200 cursor-pointer">
                  Marcar período de indisponibilidade
                </label>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[10px] text-slate-400 mb-1" htmlFor="data">
                    {marcarPeriodo ? 'Data Inicial *' : 'Data *'}
                  </label>
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">
                      📅
                    </span>
                    <input
                      id="data"
                      type="date"
                      value={novaIndispData}
                      onChange={(e) => setNovaIndispData(e.target.value)}
                      min={new Date().toISOString().split('T')[0]}
                      required
                      className="w-full rounded-xl border border-slate-700/70 bg-slate-900/80 pl-9 pr-3 py-2 text-xs text-slate-50 outline-none focus:ring-1 focus:ring-emerald-500"
                    />
                  </div>
                </div>

                {marcarPeriodo && (
                  <div>
                    <label className="block text-[10px] text-slate-400 mb-1" htmlFor="dataFim">
                      Data Final *
                    </label>
                    <div className="relative">
                      <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs">
                        📅
                      </span>
                      <input
                        id="dataFim"
                        type="date"
                        value={novaIndispDataFim}
                        onChange={(e) => setNovaIndispDataFim(e.target.value)}
                        min={novaIndispData || new Date().toISOString().split('T')[0]}
                        required={marcarPeriodo}
                        className="w-full rounded-xl border border-slate-700/70 bg-slate-900/80 pl-9 pr-3 py-2 text-xs text-slate-50 outline-none focus:ring-1 focus:ring-emerald-500"
                      />
                    </div>
                  </div>
                )}

                <div className={marcarPeriodo ? 'md:col-span-1' : 'md:col-span-2'}>
                  <label className="block text-[10px] text-slate-400 mb-1" htmlFor="motivo">
                    Motivo (opcional)
                  </label>
                  <textarea
                    id="motivo"
                    value={novaIndispMotivo}
                    onChange={(e) => setNovaIndispMotivo(e.target.value)}
                    placeholder="Ex: Viagem, trabalho, compromisso familiar..."
                    rows={2}
                    className="w-full resize-none rounded-xl border border-slate-700/70 bg-slate-900/80 px-3 py-2 text-xs text-slate-50 placeholder:text-slate-500 outline-none focus:ring-1 focus:ring-emerald-500"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={savingIndisponibilidade}
                className="mt-3 w-full inline-flex items-center justify-center rounded-2xl bg-slate-800 border border-slate-700/70 px-4 py-3 text-xs font-semibold text-slate-100 hover:bg-slate-700 disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {savingIndisponibilidade ? 'Salvando...' : 'Marcar Indisponibilidade'}
              </button>
            </form>
            
            {indisponibilidadeError && (
              <p className="mb-3 text-[11px] text-red-300 bg-red-950/40 border border-red-500/40 rounded-xl px-3 py-2">
                {indisponibilidadeError}
              </p>
            )}
            
            {/* Lista de Indisponibilidades */}
            {indisponibilidades.length === 0 ? (
              <div className="bg-slate-900/60 border border-slate-700/70 rounded-2xl p-5 text-center text-sm text-slate-400">
                Você ainda não marcou nenhuma indisponibilidade.
              </div>
            ) : (
              <div className="space-y-2">
                {indisponibilidades.map((indisponibilidade) => {
                  const dataInicio = new Date(indisponibilidade.data + 'T00:00:00').toLocaleDateString('pt-BR')
                  const dataFim = indisponibilidade.data_fim 
                    ? new Date(indisponibilidade.data_fim + 'T00:00:00').toLocaleDateString('pt-BR')
                    : null
                  const ehPeriodo = !!dataFim && indisponibilidade.data !== indisponibilidade.data_fim
                  
                  return (
                    <div
                      key={indisponibilidade.id}
                      className="bg-slate-900/60 border border-slate-700/70 rounded-2xl p-3 flex items-center justify-between shadow-sm"
                    >
                      <div className="flex-1">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-slate-300">
                            🗓️{' '}
                            {ehPeriodo ? (
                              <>
                                {dataInicio} <span className="text-emerald-400">até</span> {dataFim}
                              </>
                            ) : (
                              dataInicio
                            )}
                          </span>
                          {indisponibilidade.motivo && (
                            <span className="text-xs text-slate-400">
                              - {indisponibilidade.motivo}
                            </span>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => excluirIndisponibilidade(indisponibilidade.id)}
                        disabled={savingIndisponibilidade}
                        className="h-9 px-3 rounded-xl bg-red-600 text-[11px] font-semibold text-white hover:bg-red-500 disabled:opacity-60 disabled:cursor-not-allowed"
                      >
                        Remover
                      </button>
                    </div>
                  )
                })}
              </div>
            )}

            {/* Lista de Indisponibilidades de TODOS os membros (apenas Líder/Admin) */}
            {(user.papel === 'admin' || user.papel === 'lider') && (() => {
              // Aplica filtros de membro e período
              const indisponibilidadesFiltradas = todasIndisponibilidades
                .filter((ind) => {
                  if (filtroEquipeMembroId !== 'todos' && ind.usuario_id !== filtroEquipeMembroId) {
                    return false
                  }

                  if (filtroEquipeDataInicio && ind.data < filtroEquipeDataInicio) {
                    return false
                  }

                  if (filtroEquipeDataFim && ind.data > filtroEquipeDataFim) {
                    return false
                  }

                  return true
                })
                .sort((a, b) => a.data.localeCompare(b.data))

              const handleImprimirIndisponibilidades = () => {
                if (indisponibilidadesFiltradas.length === 0) return

                const titulo = `Indisponibilidades da Equipe - ${user.igrejaNome ?? ''}`
                const geradoEm = new Date().toLocaleString('pt-BR')

                const linhasLista = indisponibilidadesFiltradas
                  .map((ind) => {
                    const membro = membros.find((m) => m.id === ind.usuario_id)
                    const dataInicio = new Date(ind.data + 'T00:00:00').toLocaleDateString('pt-BR')
                    const dataFim = ind.data_fim
                      ? new Date(ind.data_fim + 'T00:00:00').toLocaleDateString('pt-BR')
                      : null
                    const ehPeriodo = !!dataFim && ind.data !== ind.data_fim
                    const periodoTexto = ehPeriodo ? `${dataInicio} até ${dataFim}` : dataInicio
                    const motivo = ind.motivo ?? ''

                    return `
                      <div class="row">
                        <div class="cell">${
                          (membro?.nome ?? 'Membro desconhecido').replace(/</g, '&lt;').replace(/>/g, '&gt;')
                        }</div>
                        <div class="cell">${periodoTexto}</div>
                        <div class="cell">${
                          motivo.replace(/</g, '&lt;').replace(/>/g, '&gt;')
                        }</div>
                      </div>`
                  })
                  .join('')

                const html = `<!DOCTYPE html>
                  <html>
                    <head>
                      <meta charSet="utf-8" />
                      <title>${titulo}</title>
                      <style>
                        body { font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; font-size: 12px; color: #111827; }
                        h1 { font-size: 18px; margin-bottom: 4px; }
                        p { margin: 2px 0; }
                        .grid { width: 100%; margin-top: 12px; border: 1px solid #e5e7eb; border-radius: 12px; overflow: hidden; }
                        .header { display: grid; grid-template-columns: 1.5fr 1fr 1fr; background: #f3f4f6; font-weight: 600; font-size: 11px; }
                        .row { display: grid; grid-template-columns: 1.5fr 1fr 1fr; font-size: 11px; }
                        .cell { padding: 8px 10px; border-bottom: 1px solid #e5e7eb; }
                        .row:last-child .cell { border-bottom: none; }
                      </style>
                    </head>
                    <body>
                      <h1>${titulo}</h1>
                      <p>Gerado em: ${geradoEm}</p>
                      <div class="grid">
                        <div class="header">
                          <div class="cell">Nome</div>
                          <div class="cell">Data/Período</div>
                          <div class="cell">Motivo</div>
                        </div>
                        ${linhasLista}
                      </div>
                    </body>
                  </html>`

                const janela = window.open('', '_blank')
                if (!janela) return

                janela.document.write(html)
                janela.document.close()
                janela.print()
              }

              return (
                <div className="mt-6 border-t border-slate-700 pt-4">
                  <div className="flex items-center justify-between gap-2 mb-2 flex-wrap">
                    <h3 className="text-sm font-semibold text-amber-400">📋 Indisponibilidades da Equipe</h3>
                    <div className="flex items-center gap-2 text-[11px]">
                      <button
                        type="button"
                        onClick={handleImprimirIndisponibilidades}
                        disabled={indisponibilidadesFiltradas.length === 0}
                        className="px-3 py-2 rounded-xl border border-slate-700/70 text-slate-200 hover:bg-slate-800 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        📄 Baixar PDF
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-slate-400 mb-3">
                    Veja as indisponibilidades marcadas por todos os membros. Use os filtros abaixo para refinar.
                  </p>

                  {/* Filtros */}
                  <div className="mb-3 space-y-2 text-[11px]">
                    <div>
                      <label className="block text-[10px] text-slate-400 mb-1">Membro</label>
                      <select
                        value={filtroEquipeMembroId}
                        onChange={(e) => setFiltroEquipeMembroId(e.target.value)}
                        className="w-full rounded-xl border border-slate-700/70 bg-slate-900/80 px-3 py-2 text-[11px] text-slate-50 outline-none focus:ring-1 focus:ring-emerald-500"
                      >
                        <option value="todos">Todos</option>
                        {membros
                          .slice()
                          .sort((a, b) => (a.nome ?? '').localeCompare(b.nome ?? ''))
                          .map((m) => (
                            <option key={m.id} value={m.id}>
                              {m.nome ?? 'Sem nome'}
                            </option>
                          ))}
                      </select>
                    </div>

                    <div className="flex gap-2">
                      <div className="flex-1">
                        <label className="block text-[10px] text-slate-400 mb-1">Data inicial</label>
                        <input
                          type="date"
                          value={filtroEquipeDataInicio}
                          onChange={(e) => setFiltroEquipeDataInicio(e.target.value)}
                          className="w-full rounded-xl border border-slate-700/70 bg-slate-900/80 px-3 py-2 text-[11px] text-slate-50 outline-none focus:ring-1 focus:ring-emerald-500"
                        />
                      </div>

                      <div className="flex-1">
                        <label className="block text-[10px] text-slate-400 mb-1">Data final</label>
                        <input
                          type="date"
                          value={filtroEquipeDataFim}
                          onChange={(e) => setFiltroEquipeDataFim(e.target.value)}
                          className="w-full rounded-xl border border-slate-700/70 bg-slate-900/80 px-3 py-2 text-[11px] text-slate-50 outline-none focus:ring-1 focus:ring-emerald-500"
                        />
                      </div>
                    </div>
                  </div>

                  {todasIndisponibilidades.length === 0 ? (
                    <div className="bg-slate-900/60 border border-slate-700/70 rounded-2xl p-5 text-center text-sm text-slate-400">
                      Nenhum membro marcou indisponibilidade.
                    </div>
                  ) : indisponibilidadesFiltradas.length === 0 ? (
                    <div className="bg-slate-900/60 border border-slate-700/70 rounded-2xl p-5 text-center text-xs text-slate-400">
                      Nenhum registro encontrado com os filtros selecionados.
                    </div>
                  ) : (
                    <div className="space-y-2 max-h-[300px] overflow-y-auto">
                      {indisponibilidadesFiltradas.map((ind) => {
                        const membro = membros.find((m) => m.id === ind.usuario_id)
                        const dataInicio = new Date(ind.data + 'T00:00:00').toLocaleDateString('pt-BR')
                        const dataFim = ind.data_fim
                          ? new Date(ind.data_fim + 'T00:00:00').toLocaleDateString('pt-BR')
                          : null
                        const ehPeriodo = !!dataFim && ind.data !== ind.data_fim

                        return (
                          <div
                            key={ind.id}
                            className="bg-slate-900/60 border border-slate-700/70 rounded-2xl p-3"
                          >
                            <div className="flex items-center justify-between">
                              <div className="flex-1">
                                <span className="text-sm font-semibold text-slate-200">
                                  {membro?.nome ?? 'Membro desconhecido'}
                                </span>
                                <div className="flex items-center gap-2 flex-wrap mt-1">
                                  <span className="text-xs text-red-400">
                                    {ehPeriodo ? (
                                      <>
                                        {dataInicio} <span className="text-slate-500">até</span> {dataFim}
                                      </>
                                    ) : (
                                      dataInicio
                                    )}
                                  </span>
                                  {ind.motivo && (
                                    <span className="text-xs text-slate-500">
                                      • {ind.motivo}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  )}
                </div>
              )
            })()}
          </div>
        </div>
      </section>

      {/* Mensagem de Sucesso */}
      {mensagemSucesso && (
        <div className="fixed bottom-4 right-4 bg-emerald-500 text-slate-900 px-4 py-3 rounded-2xl shadow-xl z-50 text-[11px] font-semibold">
          {mensagemSucesso}
        </div>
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
                  className="px-3 py-2 rounded-xl bg-emerald-500 text-[11px] font-semibold text-slate-900 hover:bg-emerald-400"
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
