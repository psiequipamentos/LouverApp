import { useEffect, useState } from 'react'
import type { AppUser, Categoria, MomentoCulto, Estilo } from '../types'
import { CategoriasPanel } from './Admin/CategoriasPanel'
import { MomentosPanel } from './Admin/MomentosPanel'
import { EstilosPanel } from './Admin/EstilosPanel'
import { MembrosPanel } from './Admin/MembrosPanel'
import { ImportarCSVPanel } from './Admin/ImportarCSVPanel'
import { NotificacoesPanel } from './Admin/NotificacoesPanel'

interface AdminPanelProps {
  user: AppUser
  categorias: Categoria[]
  momentos: MomentoCulto[]
  estilos: Estilo[]
  initialSection?: 'categorias' | 'momentos' | 'estilos' | 'membros' | 'importar' | 'notificacoes'
  onCategoriasChange: () => void
  onMomentosChange: () => void
  onEstilosChange: () => void
}

export function AdminPanel({
  user,
  categorias,
  momentos,
  estilos,
  initialSection = 'categorias',
  onCategoriasChange,
  onMomentosChange,
  onEstilosChange,
}: AdminPanelProps) {
  const [adminSection, setAdminSection] = useState<
    'categorias' | 'momentos' | 'estilos' | 'membros' | 'importar' | 'notificacoes'
  >(initialSection)

  useEffect(() => {
    setAdminSection(initialSection)
  }, [initialSection])

  return (
    <main className="space-y-3">
      {adminSection === 'categorias' && (
        <CategoriasPanel user={user} categorias={categorias} onCategoriasChange={onCategoriasChange} />
      )}
      {adminSection === 'momentos' && (
        <MomentosPanel user={user} momentos={momentos} onMomentosChange={onMomentosChange} />
      )}
      {adminSection === 'estilos' && (
        <EstilosPanel user={user} estilos={estilos} onEstilosChange={onEstilosChange} />
      )}
      {adminSection === 'membros' && <MembrosPanel user={user} />}
      {adminSection === 'importar' && (
        <ImportarCSVPanel
          user={user}
          categorias={categorias}
          momentos={momentos}
          estilos={estilos}
          onCategoriasChange={onCategoriasChange}
          onMomentosChange={onMomentosChange}
          onEstilosChange={onEstilosChange}
        />
      )}
      {adminSection === 'notificacoes' && <NotificacoesPanel user={user} />}
    </main>
  )
}
