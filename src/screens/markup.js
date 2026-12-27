// Lets a screen be written one element per line. The line breaks and the indent
// after them vanish, so no stray space appears between two elements.
export const markup = (strings, ...values) =>
  String.raw({ raw: strings.map(part => part.replace(/\n\s*/g, '')) }, ...values);
export const each = (list, draw) => list.map(draw).join('');
export const when = (condition, draw) => condition ? draw() : '';
export const formatTime = t => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;

// A number never breaks away from the words it belongs to, and the dot between
// two of them slips out of sight when they land on separate lines.
export const clauses = text => `<span class="clauses">${each(text.split(' · '), (part, i) => `<span class="clause">${i ? '<i> · </i>' : ''}${part}</span>`)}</span>`;
