function initials(name: string) {
  const words = name.split(' ');
  const last = words.length > 1 ? words.at(-1)![0] : '';
  return `${words[0]![0]}${last}`;
}

/** `color` picks one of the four avatar colours. Without it, the avatar is dark grey. */
export const Avatar = ({ name, color }: { name: string; color?: number }) => (
  <span className={color === undefined ? 'avatar' : `avatar c${color % 4}`}>{initials(name)}</span>
);
