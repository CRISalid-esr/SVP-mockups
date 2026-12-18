'use client'

import { publicPath } from '@/utils/publicPath'
import { HelpLink } from '@/app/[lang]/components/HelpLink'
import AutoAwesomeIcon from '@mui/icons-material/AutoAwesome'
import CloseIcon from '@mui/icons-material/Close'
import RestartAltIcon from '@mui/icons-material/RestartAlt'
import LinkIcon from '@mui/icons-material/Link'
import {
  Avatar,
  Box,
  Fab,
  IconButton,
  Paper,
  Tooltip,
  Typography,
  useMediaQuery,
} from '@mui/material'
import {
  alpha,
  ThemeProvider,
  useTheme,
  type Theme,
} from '@mui/material/styles'
import { ChatBox } from '@mui/x-chat'
import type { ChatLocaleText, ChatMessage, ChatUser } from '@mui/x-chat-headless'
import { useMemo, useState } from 'react'
import { TOPBAR_HEIGHT } from '@/app/[lang]/layouts/shell'
import { createCrisalidMockAdapter } from './mockAgent'
import { CHAT_DOCK_WIDTH, usePageAgent } from './pageAgent'

/**
 * Widget « Assistant de Recherche CRISalid » — bouton flottant en bas à droite,
 * panneau dépliable construit sur @mui/x-chat (ChatBox). Version maquette :
 * les réponses proviennent d'un adaptateur mock qui simule le CRISalid Graph
 * Agent (appels d'outils sur le graphe + streaming). La conversation vit dans
 * le sessionStorage : conservée à la navigation, oubliée à la fermeture de
 * l'onglet.
 *
 * Une page peut se brancher sur l'assistant (pageAgent.ts) : le panneau se
 * cale alors à droite de l'écran, sans le masquer, et l'assistant agit sur la
 * page en appelant ses actions.
 */

const STORAGE_KEY = 'crisalid-chat-messages'

/**
 * @mui/x-chat (v9 alpha) appelle `theme.alpha()`, une méthode ajoutée au thème
 * en MUI v7 et absente du thème v6 du projet. On étend le thème ambiant avec
 * cette méthode, localement au widget (les autres composants ne la voient pas).
 */
const withChatThemeCompat = (outerTheme: Theme): Theme => {
  const themed = outerTheme as Theme & {
    alpha?: (color: string, opacity: number) => string
  }
  if (typeof themed.alpha === 'function') return outerTheme
  return {
    ...outerTheme,
    alpha: (color: string, opacity: number) => alpha(color, opacity),
  } as Theme
}

const SUGGESTIONS = [
  'Que sais-tu faire ?',
  'Quels sont les domaines de recherche du LPPL ?',
  'Y a-t-il des collaborations entre le CRCI2NA et la Belgique ?',
  'Qui travaille sur les batteries du futur ?',
]

const MEMBERS: ChatUser[] = [
  { id: 'me', role: 'user', displayName: 'Vous' },
  {
    id: 'crisalid-agent',
    role: 'assistant',
    displayName: 'Assistant CRISalid',
    avatarUrl: publicPath('/crisalid.png'),
  },
]

const TOOL_STATE_LABELS: Record<string, string> = {
  'input-streaming': 'En cours…',
  'input-available': 'En cours…',
  'approval-requested': 'À confirmer',
  'approval-responded': 'En cours…',
  'output-available': 'Terminé',
  'output-error': 'Échec',
  'output-denied': 'Non appliqué',
}

const FR_LOCALE: Partial<ChatLocaleText> = {
  composerInputPlaceholder: 'Votre question…',
  composerInputAriaLabel: 'Question',
  composerSendButtonLabel: 'Envoyer',
  messageCopyButtonLabel: 'Copier',
  messageCopyCodeButtonLabel: 'Copier le code',
  messageCopiedCodeButtonLabel: 'Copié',
  messageToolInputLabel: 'Paramètres',
  messageToolOutputLabel: 'Résultat',
  messageToolApproveButtonLabel: 'Appliquer',
  messageToolDenyButtonLabel: 'Ne pas appliquer',
  threadNoMessagesLabel: 'Assistant de Recherche CRISalid',
  threadNoMessagesHelperText:
    'Posez vos questions sur la recherche à Nantes Université : publications, laboratoires, domaines d’expertise…',
  suggestionsLabel: 'Questions suggérées',
  retryButtonLabel: 'Réessayer',
  genericErrorLabel: 'Une erreur est survenue',
  loadingLabel: 'Chargement…',
  scrollToBottomLabel: 'Aller en bas de la conversation',
  messageAuthorUserLabel: 'Vous',
  messageAuthorAssistantLabel: 'Assistant CRISalid',
  messageListLabel: 'Fil de la conversation',
  composerLandmarkLabel: 'Saisie de la question',
  responseStreamingStartedAnnouncement: 'L’assistant répond',
  responseStreamingCompletedAnnouncement: 'Réponse terminée',
  toolStateLabel: (state) => TOOL_STATE_LABELS[state] ?? state,
}

function loadMessages(): ChatMessage[] {
  if (typeof window === 'undefined') return []
  try {
    const parsed = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || '[]')
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter(
        (message): message is ChatMessage =>
          message &&
          (message.role === 'user' || message.role === 'assistant') &&
          Array.isArray(message.parts),
      )
      .map(closeInterruptedApprovals)
  } catch {
    return []
  }
}

/**
 * Une demande d'accord restée sans réponse (page rechargée) ne peut plus
 * aboutir : on la ferme plutôt que de laisser des boutons sans effet.
 */
function closeInterruptedApprovals(message: ChatMessage): ChatMessage {
  const parts = message.parts.map((part) => {
    if (part.type !== 'tool' && part.type !== 'dynamic-tool') return part
    const { state } = part.toolInvocation
    if (state !== 'approval-requested' && state !== 'approval-responded') return part
    return {
      ...part,
      toolInvocation: {
        ...part.toolInvocation,
        state: 'output-denied' as const,
        approval: { approved: false, reason: 'Interrompu' },
      },
    }
  })
  return { ...message, parts } as ChatMessage
}

function saveMessages(messages: ChatMessage[]) {
  try {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify(messages.slice(-40)))
  } catch {
    /* quota plein : la conversation reste en mémoire */
  }
}

export default function ChatWidget() {
  const open = usePageAgent((state) => state.open)
  const setOpen = usePageAgent((state) => state.setOpen)
  const agent = usePageAgent((state) => state.agent)
  const [resetKey, setResetKey] = useState(0)
  const [initialMessages, setInitialMessages] =
    useState<ChatMessage[]>(loadMessages)
  const adapter = useMemo(() => createCrisalidMockAdapter(), [])
  const outerTheme = useTheme()
  const chatTheme = useMemo(
    () => withChatThemeCompat(outerTheme),
    [outerTheme],
  )
  const isMobile = useMediaQuery(outerTheme.breakpoints.down('md'))
  // Branché sur une page : le panneau se cale à droite, la page reste visible.
  const docked = Boolean(agent) && !isMobile
  const localeText = useMemo<Partial<ChatLocaleText>>(
    () =>
      agent
        ? {
            ...FR_LOCALE,
            composerInputPlaceholder: 'Votre demande…',
            threadNoMessagesHelperText: agent.helperText,
          }
        : FR_LOCALE,
    [agent],
  )

  const handleReset = () => {
    try {
      sessionStorage.removeItem(STORAGE_KEY)
    } catch {
      /* ignore */
    }
    setInitialMessages([])
    setResetKey((key) => key + 1)
  }

  if (!open) {
    return (
      <Tooltip title='Assistant de Recherche CRISalid' placement='left'>
        <Fab
          data-tour='assistant'
          color='primary'
          aria-label={`Ouvrir l'assistant de recherche CRISalid`}
          onClick={() => setOpen(true)}
          sx={{ position: 'fixed', bottom: 24, right: 24, zIndex: 1250 }}
        >
          <AutoAwesomeIcon />
        </Fab>
      </Tooltip>
    )
  }

  return (
    <Paper
      component='aside'
      aria-label='Assistant de Recherche CRISalid'
      elevation={docked ? 0 : 8}
      sx={
        docked
          ? {
              position: 'fixed',
              top: TOPBAR_HEIGHT,
              right: 0,
              bottom: 0,
              zIndex: 1050,
              width: CHAT_DOCK_WIDTH,
              display: 'flex',
              flexDirection: 'column',
              borderRadius: 0,
              borderLeft: 1,
              borderColor: 'divider',
              overflow: 'hidden',
            }
          : {
              position: 'fixed',
              bottom: 24,
              right: 24,
              zIndex: 1350,
              width: 400,
              maxWidth: 'calc(100vw - 32px)',
              height: 640,
              maxHeight: 'calc(100vh - 96px)',
              display: 'flex',
              flexDirection: 'column',
              borderRadius: 3,
              overflow: 'hidden',
            }
      }
    >
      {/* Entête */}
      <Box
        sx={{
          display: 'flex',
          alignItems: 'center',
          gap: 1.5,
          px: 2,
          py: 1.5,
          bgcolor: 'primary.main',
          color: 'primary.contrastText',
        }}
      >
        <Avatar
          src={publicPath('/crisalid.png')}
          alt='CRISalid'
          sx={{ width: 36, height: 36, bgcolor: 'common.white', p: 0.5 }}
        />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography variant='subtitle2' sx={{ fontWeight: 700, lineHeight: 1.2 }}>
            Assistant de Recherche CRISalid
          </Typography>
          {agent ? (
            <Typography
              variant='caption'
              noWrap
              sx={{ display: 'flex', alignItems: 'center', gap: 0.5, opacity: 0.9 }}
            >
              <LinkIcon sx={{ fontSize: 14 }} aria-hidden />
              {`Agit sur la page « ${agent.title} »`}
            </Typography>
          ) : (
            <Typography variant='caption' noWrap sx={{ display: 'block', opacity: 0.85 }}>
              {`Publications, laboratoires, domaines d'expertise…`}
            </Typography>
          )}
        </Box>
        <HelpLink topic='assistant' sx={{ color: 'inherit' }} />
        <Tooltip title='Nouvelle conversation'>
          <IconButton size='small' onClick={handleReset} sx={{ color: 'inherit' }}>
            <RestartAltIcon fontSize='small' />
          </IconButton>
        </Tooltip>
        <Tooltip title='Réduire'>
          <IconButton
            size='small'
            onClick={() => setOpen(false)}
            sx={{ color: 'inherit' }}
          >
            <CloseIcon fontSize='small' />
          </IconButton>
        </Tooltip>
      </Box>

      {/* Conversation */}
      <ThemeProvider theme={chatTheme}>
        <ChatBox
          key={resetKey}
          adapter={adapter}
          members={MEMBERS}
          initialMessages={initialMessages}
          onMessagesChange={saveMessages}
          suggestions={agent?.suggestions ?? SUGGESTIONS}
          suggestionsAutoSubmit
          localeText={localeText}
          density='compact'
          features={{
            conversationHeader: false,
            attachments: false,
            helperText: false,
          }}
          sx={{ flex: 1, minHeight: 0, border: 'none', borderRadius: 0 }}
        />
      </ThemeProvider>

      {/* Bandeau maquette */}
      <Typography
        variant='caption'
        align='center'
        sx={{ py: 0.5, color: 'text.secondary', bgcolor: 'action.hover' }}
      >
        {agent
          ? 'Maquette — réponses simulées, actions réelles sur la page'
          : 'Maquette — réponses simulées'}
      </Typography>
    </Paper>
  )
}
