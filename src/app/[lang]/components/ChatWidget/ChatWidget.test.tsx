/**
 * Test de régression : le rendu des réponses de l'assistant (appels d'outils
 * + markdown streamé) ne doit pas crasher avec le thème MUI v6 du projet.
 * @mui/x-chat attend `theme.alpha()` (MUI v7) — voir withChatThemeCompat.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { act } from 'react'
import ChatWidget from './ChatWidget'
import { PageAgent, usePageAgent } from './pageAgent'

if (typeof global.ReadableStream === 'undefined') {
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const { ReadableStream } = require('stream/web')
  ;(global as unknown as { ReadableStream: unknown }).ReadableStream =
    ReadableStream
}

describe('ChatWidget', () => {
  beforeEach(() => {
    sessionStorage.clear()
    usePageAgent.setState({ agent: null, open: false, announcements: [] })
  })

  it('affiche le bouton flottant puis le panneau avec les suggestions', async () => {
    render(<ChatWidget />)

    fireEvent.click(
      screen.getByRole('button', {
        name: /Ouvrir l'assistant de recherche CRISalid/i,
      }),
    )

    expect(
      screen.getByText('Assistant de Recherche CRISalid'),
    ).toBeInTheDocument()
    expect(
      await screen.findByText(/domaines de recherche du LPPL/i),
    ).toBeInTheDocument()
  })

  it('répond à la question LPPL (appels d’outils + streaming) sans crasher', async () => {
    render(<ChatWidget />)

    fireEvent.click(
      screen.getByRole('button', {
        name: /Ouvrir l'assistant de recherche CRISalid/i,
      }),
    )

    // Clique la suggestion LPPL (auto-submit)
    fireEvent.click(await screen.findByText(/domaines de recherche du LPPL/i))

    // Attend la fin du streaming : le texte final contient "bi-site"
    await waitFor(
      () => {
        expect(screen.getByText(/bi-site/i)).toBeInTheDocument()
      },
      { timeout: 15000 },
    )
  }, 20000)
  describe('branché sur une page', () => {
    const rename = jest.fn((input: Record<string, unknown>) => ({ renommé: input.label }))
    const agent: PageAgent = {
      id: 'test-page',
      title: 'Page de test',
      helperText: 'J’agis sur la page de test.',
      suggestions: ['Renomme le thème'],
      getContext: () => ({ écran: 'Liste' }),
      plan: () => [
        { type: 'text', text: 'Je propose « Nouveau nom ».' },
        { type: 'tool', name: 'rename', input: { label: 'Nouveau nom' }, confirm: true },
        { type: 'text', text: (outputs) => (outputs[outputs.length - 1].denied ? 'Rien changé.' : 'Renommé à l’écran.') },
      ],
      help: 'Aide de la page',
      tools: { rename },
    }

    beforeEach(() => {
      rename.mockClear()
      usePageAgent.getState().register(agent)
    })

    it('n’exécute l’action de la page qu’après accord dans le chat', async () => {
      render(<ChatWidget />)
      act(() => usePageAgent.getState().setOpen(true))
      expect(screen.getByText('Agit sur la page « Page de test »')).toBeInTheDocument()

      fireEvent.click(await screen.findByText('Renomme le thème'))
      const apply = await screen.findByRole('button', { name: 'Appliquer' }, { timeout: 8000 })
      expect(rename).not.toHaveBeenCalled()

      fireEvent.click(apply)
      await waitFor(() => expect(screen.getByText('Renommé à l’écran.')).toBeInTheDocument(), { timeout: 8000 })
      expect(rename).toHaveBeenCalledWith({ label: 'Nouveau nom' })
    }, 20000)

    it('affiche un message que la page fait dire à l’assistant', async () => {
      render(<ChatWidget />)
      act(() => usePageAgent.getState().announce('Bonjour, j’ai préparé 5 thèmes.'))
      expect(await screen.findByText('Bonjour, j’ai préparé 5 thèmes.')).toBeInTheDocument()
      expect(usePageAgent.getState().announcements).toHaveLength(0)
    })
  })
})
