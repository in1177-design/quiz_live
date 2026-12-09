// The player's avatar in a circle: their selfie, or the emoji they picked. One component for the
// quiz and the activity (quest) screens, so a design change here shows up everywhere.
export default function AvatarBadge({ avatar, size = 84, borderColor = 'var(--accent)', style }) {
  return (
    <div
      style={{
        width: size, height: size, borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center',
        fontSize: Math.round(size * 0.52), background: 'var(--surface-strong)', border: `2px solid ${borderColor}`, overflow: 'hidden',
        flexShrink: 0, ...style,
      }}
    >
      {avatar?.type === 'photo'
        ? <img src={avatar.value} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
        : avatar?.value}
    </div>
  );
}
