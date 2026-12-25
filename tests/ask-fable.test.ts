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
  const notes: number[] = []
  on('ui.toast', () => ({ value: undefined }))
  on('prompt.submit', (_, e) => {
    notes.push(e.context?.length ?? 0)
    return { text: e.text }
  })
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
  expect(notes).toEqual([0, 0, 1, 0])
  await ui.unmount()
})

test('a click in the status bar turns it on, and a second click off', async $ => {
  const ui = await $.ui.mount({
    plugin: 'ask-fable',
    component: 'BesidePrompt',
    surface: 'terminal',
    props: { maxColumns: 40, floatRows: 10, floatColumns: 100, isWorking: false, view: {} },
  })
  const click = () => ui.pointer({ type: 'down', x: 2, y: 0, button: 'left' })
  const label = async () => (await ui.find({ type: 'Text', in: 'ask' }))?.text

  expect(await label()).toBe('[ Ask Fable ]')
  await click()
  expect(await label()).toBe('[ Fable: ON ]')
  await click()
  expect(await label()).toBe('[ Ask Fable ]')
  await ui.unmount()
})
