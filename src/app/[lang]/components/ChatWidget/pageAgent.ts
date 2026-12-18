import { create } from 'zustand'

/**
 * Pont entre une page et l'assistant de recherche.
 *
 * Une page peut confier son écran à l'assistant : elle déclare son état (le
 * contexte joint à chaque message) et les actions qu'il a le droit d'appeler.
 * L'assistant ne modifie rien lui-même : il demande une action, la page
 * l'exécute avec les mêmes fonctions que ses boutons, et l'écran suit.
 *
 * Dans la cible, `plan` est le modèle de langage (un agent LangGraph de
 * crisalid-agents) : il reçoit le message et le contexte, et renvoie des
 * appels d'outils que le navigateur exécute (outils « côté client »). Dans la
 * maquette, `plan` est un interpréteur à règles écrit par la page.
 */

/** Étape d'une réponse : appel d'une action de la page, ou texte. */
export type AgentStep =
  | {
      type: 'tool'
      name: string
      input: Record<string, unknown>
      /** Demande l'accord de la personne dans le chat avant d'exécuter l'action. */
      confirm?: boolean
    }
  | {
      type: 'text'
      /** Une fonction reçoit les résultats des actions déjà exécutées. */
      text: string | ((outputs: AgentOutput[]) => string)
    }

export interface AgentOutput {
  name: string
  output?: unknown
  /** Refusée dans le chat. */
  denied?: boolean
  error?: string
}

export interface PageAgent {
  id: string
  /** Nom de la page, affiché dans l'entête du chat. */
  title: string
  /** Texte d'accueil d'une conversation vide. */
  helperText: string
  suggestions: string[]
  /** Résumé de l'écran joint à chaque message, montré dans le chat. */
  getContext: () => Record<string, unknown>
  /** Transforme une demande en étapes ; null si la demande ne concerne pas la page. */
  plan: (message: string) => AgentStep[] | null
  /** Ce que l'assistant sait faire ici, quand la demande n'est pas comprise. */
  help: string
  /** Actions exécutées par la page. Une exception est rapportée dans le chat. */
  tools: Record<string, (input: Record<string, unknown>) => unknown>
}

interface Announcement {
  id: string
  text: string
}

interface PageAgentState {
  agent: PageAgent | null
  /** Panneau du chat ouvert. */
  open: boolean
  /** Messages que la page fait dire à l'assistant, en attente d'affichage. */
  announcements: Announcement[]
  /** Branche une page ; renvoie la fonction qui la débranche. */
  register: (agent: PageAgent) => () => void
  setOpen: (open: boolean) => void
  /** L'assistant prend la parole (le chat s'ouvre). */
  announce: (text: string) => void
  takeAnnouncements: () => Announcement[]
}

let announcementCount = 0

export const usePageAgent = create<PageAgentState>((set, get) => ({
  agent: null,
  open: false,
  announcements: [],
  register: (agent) => {
    set({ agent })
    return () => {
      if (get().agent === agent) set({ agent: null })
    }
  },
  setOpen: (open) => set({ open }),
  announce: (text) => {
    announcementCount += 1
    set((state) => ({
      open: true,
      announcements: [...state.announcements, { id: `announcement-${Date.now()}-${announcementCount}`, text }],
    }))
  },
  takeAnnouncements: () => {
    const pending = get().announcements
    if (pending.length) set({ announcements: [] })
    return pending
  },
}))

/** Largeur du chat ancré à droite de l'écran quand une page lui est branchée. */
export const CHAT_DOCK_WIDTH = 400
