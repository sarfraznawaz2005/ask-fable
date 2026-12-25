import type { ClientModule } from 'claude-code'

// The status bar's own area takes links only, so the button is a clickable region.
const Button: ClientModule<{ isArmed: boolean }, { isHovered: boolean }> = ({ isArmed }, surface) => {
  const { Text } = surface.elements

  surface.onPointer(e => {
    if (e.type === 'down' && e.button === 'left') surface.post('toggle')
    if (e.type === 'enter' || e.type === 'leave') surface.setState({ isHovered: e.type === 'enter' })
  })

  return (
    <Text bold={isArmed} inverse={isArmed || surface.state?.isHovered === true}>
      {isArmed ? '[ Fable: ON ]' : '[ Ask Fable ]'}
    </Text>
  )
}

export default Button
