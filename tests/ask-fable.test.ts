import { expect, test } from 'claude-code/testing'

const BAND = {
  plugin: 'ask-fable',
  component: 'AbovePrompt',
  surface: 'terminal',
  props: {
    hasSurvey: false,
    isCollapsed: false,
    isWorking: false,
    maxRows: 10,
    bodyColumns: 100,
    scroll: { offset: 0, bodyRows: 10 },
    view: {},
  },
} as const

test('one click sends one whole user turn to Fable, and no other', async ($, on) => {
  const models: string[] = []
  on('ui.toast', () => ({ value: undefined }))
  on('prompt.submit', (_, e) => ({ text: e.text }))
  on('turn.start', (_, e) => ({ turnId: e.turnId }))
  on('turn.complete', () => ({ text: '' }))
  on('turn.step', async function* (_, e) {
    models.push(e.model)
    return { turnId: e.turnId, index: e.index, answer: '', toolUses: [], stopReason: 'end_turn', usage: null }
  })

  const step = async (turnId: string, index: number, agentId?: string) => {
    for await (const _ of $.turn.step({ turnId, index, model: 'opus', messageCount: 1, ...(agentId ? { agentId } : {}) })) { /* drain */ }
  }
  const turn = async (turnId: string, kind: 'composer' | 'task-notification') => {
    await $.prompt.submit({ text: 'hi', wait: false, origin: { kind } })
    await $.turn.start({ text: 'hi', turnId })
    await step(turnId, 0)
    await step(turnId, 1)
    if (turnId === 't3') await step('sub', 0, 'agent-1')
    await $.turn.complete({ turnId, reason: 'answer', answer: '', durationMs: 1, isAborted: false })
  }

  const ui = await $.ui.mount(BAND)
  await turn('t1', 'composer')
  await ui.press({ key: 'ask' })
  await turn('t2', 'task-notification')
  await turn('t3', 'composer')
  await turn('t4', 'composer')

  expect(models).toEqual(['opus', 'opus', 'opus', 'opus', 'fable', 'fable', 'opus', 'opus', 'opus'])
  await ui.unmount()
})
