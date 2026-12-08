export default function Avatar({ name, size = 'md', image }) {
  const initials = (name || 'User').split(' ').map(part => part[0]).join('').slice(0, 2).toUpperCase()

  return (
    <div className={`avatar avatar-${size}`} style={image ? { backgroundImage: `url(${image})` } : undefined}>
      {image ? '' : initials}
    </div>
  )
}
