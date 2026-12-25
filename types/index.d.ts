declare module 'claude-code' {
  interface PluginState {
    'ask-fable': { isArmed: AskFableArmed }
  }
}
export type AskFableArmed = boolean
