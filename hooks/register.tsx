import { atom, read, update } from 'claude-code'
import type { Register } from 'claude-code'

import type { AskFableArmed } from '../types'

const off: AskFableArmed = false
const armed = atom({ plugin: 'ask-fable', key: 'isArmed' } as const, off)

export const register: Register = on => {
  let isUserPrompt = false
  let fableTurn: string | undefined
  let answeredBy: string | undefined

  on('prompt.submit', ($, e, next) => {
    // A background notice also starts a turn; it must not use up the click.
    isUserPrompt = e.origin.kind === 'composer' && !e.isMeta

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
    if (e.props.hasSurvey) return next(e)

    const isArmed = await read($, armed)
    const { Box, Button } = $.ui.resolve(e)

    return (
      <Box>
        <Button
          key="ask"
          label={isArmed ? 'Fable is ON for your next message (click to cancel)' : 'Ask Fable'}
          variant={isArmed ? 'primary' : 'secondary'}
          onPress={() => update($, armed, isOn => !isOn)}
        />
      </Box>
    )
  })
}
