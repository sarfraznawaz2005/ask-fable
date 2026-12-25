import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { AskFableArmed } from '../types'

const off: AskFableArmed = false
// The system prompt still names the session's model, so the message corrects it.
const NOTE =
  'Model change for this message: the user clicked Ask Fable, and Claude Code now runs this turn on the latest Claude Fable model. ' +
  'This replaces the line "You are powered by the model named ..." in the system prompt for this turn. ' +
  'Your model name for this turn is Claude Fable (the newest Fable version and ID listed in the system prompt). ' +
  'From the next message on, the system prompt line is right again. Do not mention this note unless asked.'

const armed = atom({ plugin: 'ask-fable', key: 'isArmed' } as const, off)

export const register: Register = on => {
  let isUserPrompt = false
  let fableTurn: string | undefined
  let answeredBy: string | undefined

  on('prompt.submit', async ($, e, next) => {
    // A background notice also starts a turn; it must not use up the click.
    isUserPrompt = e.origin.kind === 'composer' && !e.isMeta

    // With a turnId it joins a turn that already runs on the usual model.
    if (isUserPrompt && e.turnId === undefined && (await read($, armed))) {
      return next({ ...e, context: [...(e.context ?? []), NOTE] })
    }

    return next(e)
  })

  on('turn.start', async ($, e, next) => {
    if (e.agentId !== undefined) return next(e)

    if (isUserPrompt && (await read($, armed))) {
      fableTurn = e.turnId
      answeredBy = undefined
      await update($, armed, () => false)
    }
    isUserPrompt = false

    return next(e)
  })

  on('turn.step', async function* ($, e, next) {
    if (e.agentId !== undefined || e.turnId !== fableTurn) return yield* next(e)

    // The alias is the latest Fable this Claude Code knows. Only this request
    // names it, so the session's own model never changes.
    const result = yield* next({ ...e, model: 'fable' })
    answeredBy = result.usage?.model ?? answeredBy

    return result
  })

  on('turn.complete', ($, e, next) => {
    if (e.turnId === fableTurn) {
      fableTurn = undefined
      if (answeredBy) $.ui.toast(`Answered by ${answeredBy}. Back to your model.`)
    }

    return next(e)
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    // Elsewhere there is no room beside the prompt, so the button goes above it.
    const isBeside = e.surface === 'terminal' && e.viewport?.isFullscreen === true
    if (e.props.hasSurvey || isBeside) return next(e)

    const isArmed = await read($, armed)
    const { Box, Button } = $.ui.resolve(e)

    return (
      <Box marginTop={1}>
        <Button
          key="ask"
          label={isArmed ? 'Fable is ON for your next message (click to cancel)' : 'Ask Fable'}
          variant={isArmed ? 'primary' : 'secondary'}
          onPress={() => update($, armed, isOn => !isOn)}
        />
      </Box>
    )
  })

  // Fullscreen terminal: the right end of the status bar.
  on('ui.render', { component: 'BesidePrompt', surface: 'terminal' }, async ($, e) => {
    const isArmed = await read($, armed)
    const { Box, Client } = $.ui.resolve(e)

    return (
      // Zero wide, so the message box keeps its width; the button floats from it.
      <Box width={0} height={1}>
        <Box position="absolute" bottom={1} right={0} width={13}>
          <Client key="ask" module="./button.tsx" props={{ isArmed }} width={13} height={1} />
        </Box>
      </Box>
    )
  })

  on('ui.message', { element: 'ask' }, async ($, e, next) => {
    await update($, armed, isOn => !isOn)

    return next(e)
  })
}
