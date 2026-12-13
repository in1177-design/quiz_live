// A face in a circle, for every game: a player's selfie or the emoji they picked, or, for a team
// (no avatar), a disc in the team colour with the team's first letter. One component for the quiz
// and the quest screens, so a design change here shows up everywhere.
// size: px number, or any CSS length (e.g. clamp()) so it can shrink with the screen.
// glow: a soft shadow in the border colour (podium).
export default function AvatarBadge({ avatar, color, name, size = 84, borderColor = 'var(--accent)', borderWidth = 2, glow = false, style }) {
  const team = !avatar && color;
  return (
    <div
      style={{
        width: size, height: size, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
        containerType: 'size', overflow: 'hidden', flexShrink: 0,
        background: team ? color : 'var(--surface-strong)', border: `${borderWidth}px solid ${borderColor}`,
        boxShadow: glow ? `0 10px 28px color-mix(in srgb, ${borderColor} 45%, transparent)` : 'none',
        ...style,
      }}
    >
      {avatar?.type === 'photo'
        ? <img src={avatar.value} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        : (
          <span style={{ fontSize: '52cqw', lineHeight: 1, fontWeight: 'var(--fw-black)', color: team ? 'var(--color-on-primary)' : 'var(--color-text)' }}>
            {avatar?.value || (team ? (name || '').trim().charAt(0) : '')}
          </span>
        )}
    </div>
  );
}
